import { create } from "zustand";
import { calculateDeliveryTariffs, createOrder, type DeliveryTariff } from "@/shared/api";
import { useCartStore, type CartProductItem } from "@/entities/cart/@x/order";
import { shippingMethodsConfig } from "../config/shipping-methods";

export interface ShippingAddressState {
  fullAddress: string;
  firstName: string;
  lastName: string;
  middleName: string;
  email: string;
  phone: string;
  city: string;
  postalCode: string;
  comment: string;
}

export interface DeliveryMetaState {
  tariffId: string | null;
  tariffName: string | null;
  price: number;
  postOfficeCode?: string | null;
  postOfficeAddress?: string | null;
  estimatedTime?: string | null;
}

export interface DeliveryCalculationState {
  status: "idle" | "loading" | "ready" | "error";
  tariffs: DeliveryTariff[];
  message: string | null;
  /** Индекс/адрес, для которого выполнен последний расчёт */
  requestedFor: string | null;
}

export interface CreatedOrderItem {
  variantId: string;
  productId: string;
  name: string;
  volume: string;
  price: number;
  quantity: number;
  previewImage: string | null;
  slug: string | null;
}

export interface CreatedOrderRecord {
  id: number;
  orderNumber: string;
  status: string;
  createdAt: string;
  customerName: string;
  email: string;
  phone: string;
  deliveryMethod: string;
  deliveryCompany: string | null;
  deliveryType: string | null;
  deliveryPrice: number;
  address: string | null;
  pochtaTariffId: string | null;
  pochtaTariffName: string | null;
  cdekTariffId: string | null;
  cdekTariffName: string | null;
  paymentMethod?: string;
  comment: string | null;
  productsTotal: number;
  totalPrice: number;
  items: CreatedOrderItem[];
}

export interface ShippingConfigNode {
  id: string;
  name: string;
  price?: number;
  description?: string;
  time?: string;
  variants?: ShippingConfigNode[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function resolveShippingLeaf(
  path: string[],
  nodes: ShippingConfigNode[] = shippingMethodsConfig,
): {
  leaf: ShippingConfigNode | null;
  trail: ShippingConfigNode[];
  isComplete: boolean;
} {
  if (!Array.isArray(path) || path.length === 0) {
    return { leaf: null, trail: [], isComplete: false };
  }

  let currentList = nodes;
  const trail: ShippingConfigNode[] = [];

  for (const id of path) {
    const found = currentList.find((item) => item.id === id);
    if (!found) {
      return { leaf: null, trail, isComplete: false };
    }
    trail.push(found);
    currentList = found.variants ?? [];
  }

  const last = trail[trail.length - 1] ?? null;
  const hasChildren = Boolean(last?.variants && last.variants.length > 0);
  return {
    leaf: last,
    trail,
    isComplete: Boolean(last) && !hasChildren,
  };
}

export function getStep1ValidationMessage(params: {
  shippingAddress: ShippingAddressState;
  selectedShippingPath: string[];
  cartItems: CartProductItem[];
  deliveryMeta?: DeliveryMetaState;
}): string | null {
  const { shippingAddress, selectedShippingPath, cartItems, deliveryMeta } =
    params;
  const availableItems = cartItems.filter(
    (item) => item.stock > 0 && !item.isOutOfStock,
  );
  const hasOutOfStock = cartItems.some(
    (item) => item.stock <= 0 || item.isOutOfStock,
  );

  if (availableItems.length === 0 || hasOutOfStock) {
    return "В корзине есть недоступные товары или она пуста";
  }
  if (!shippingAddress.firstName.trim()) {
    return "Укажите имя получателя";
  }
  if (!shippingAddress.lastName.trim()) {
    return "Укажите фамилию получателя";
  }
  if (shippingAddress.phone.replace(/\D/g, "").length < 10) {
    return "Укажите корректный номер телефона";
  }
  if (!EMAIL_RE.test(shippingAddress.email.trim())) {
    return "Укажите корректный e-mail";
  }

  const shippingResolution = resolveShippingLeaf(selectedShippingPath);
  if (!shippingResolution.isComplete) {
    if (selectedShippingPath[0] === "delivery") {
      if (!selectedShippingPath[1]) {
        return "Выберите службу доставки (Почта России или СДЭК)";
      }
      return "Выберите вариант доставки";
    }
    return "Выберите способ получения заказа";
  }

  if (
    selectedShippingPath[0] === "delivery" &&
    shippingAddress.fullAddress.trim().length < 3
  ) {
    return "Укажите адрес или населённый пункт доставки";
  }

  // Для Почты России цена и тариф зависят от индекса получателя.
  if (selectedShippingPath[1] === "russian_post") {
    if (!/^\d{6}$/.test(shippingAddress.postalCode.trim())) {
      return "Укажите почтовый индекс из 6 цифр или выберите адрес из подсказок";
    }
    if (!deliveryMeta?.tariffId) {
      return "Дождитесь расчёта тарифов Почты России и выберите тариф";
    }
  }

  return null;
}

export function validateOrderStep(
  step: number,
  params: {
    shippingAddress: ShippingAddressState;
    selectedShippingPath: string[];
    selectedPaymentType: string;
    agreeToTerms: boolean;
    agreeToPersonalData: boolean;
    isSubmitting: boolean;
    cartItems: CartProductItem[];
    deliveryMeta?: DeliveryMetaState;
  },
): boolean {
  switch (step) {
    case 1:
      return (
        getStep1ValidationMessage({
          shippingAddress: params.shippingAddress,
          selectedShippingPath: params.selectedShippingPath,
          cartItems: params.cartItems,
          deliveryMeta: params.deliveryMeta,
        }) === null
      );
    case 2:
      return params.selectedPaymentType === "email_confirmation";
    case 3:
      return (
        !params.isSubmitting &&
        params.agreeToTerms &&
        params.agreeToPersonalData &&
        validateOrderStep(1, params) &&
        validateOrderStep(2, params)
      );
    default:
      return false;
  }
}

export function calculateOrderSummary(params: {
  cartItems: CartProductItem[];
  selectedShippingPath: string[];
  deliveryMeta: DeliveryMetaState;
}): {
  subtotal: number;
  shipping: number;
  total: number;
} {
  const { cartItems, selectedShippingPath, deliveryMeta } = params;
  const subtotal = cartItems
    .filter((item) => item.stock > 0 && !item.isOutOfStock)
    .reduce((sum, item) => sum + item.price * item.cartQuantity, 0);

  const shipping =
    selectedShippingPath[0] === "delivery"
      ? Math.max(0, Number(deliveryMeta.price) || 0)
      : 0;

  return {
    subtotal,
    shipping,
    total: subtotal + shipping,
  };
}

const POCHTA_COURIER_OBJECT = "7030";

const initialDeliveryCalculation: DeliveryCalculationState = {
  status: "idle",
  tariffs: [],
  message: null,
  requestedFor: null,
};

/** Тарифы Почты России: в отделение — всё, кроме EMS; курьер — только EMS. */
export function getDeliveryTariffsForType(
  tariffs: DeliveryTariff[],
  deliveryType: string | undefined,
): DeliveryTariff[] {
  if (!deliveryType) return [];
  return tariffs.filter((tariff) =>
    deliveryType === "courier"
      ? tariff.object === POCHTA_COURIER_OBJECT
      : tariff.object !== POCHTA_COURIER_OBJECT,
  );
}

export function formatDeliveryTerm(
  delivery?: { min?: number | null; max?: number | null; deadline?: string | null } | null,
): string {
  if (!delivery) return "";
  const { min, max, deadline } = delivery;

  if (min != null && max != null) {
    return min === max
      ? `Срок доставки до ${max} дн.`
      : `Срок доставки от ${min} до ${max} дн.`;
  }

  if (deadline) {
    const datePart = String(deadline).split("T")[0];
    if (datePart.length === 8) {
      return `Ориентировочно до ${datePart.slice(6, 8)}.${datePart.slice(4, 6)}.${datePart.slice(0, 4)}`;
    }
    return `Ориентировочно до ${deadline}`;
  }

  return "";
}

interface OrderStore {
  isLoading: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  currentStep: number;
  agreeToTerms: boolean;
  agreeToPersonalData: boolean;
  selectedPaymentType: string;
  selectedShippingPath: string[];
  shippingAddress: ShippingAddressState;
  deliveryMeta: DeliveryMetaState;
  deliveryCalculation: DeliveryCalculationState;
  createdOrder: CreatedOrderRecord | null;

  setAgreeToTerms: (agree: boolean) => void;
  setAgreeToPersonalData: (agree: boolean) => void;
  setSelectedPaymentType: (paymentType: string) => void;
  setSelectedShippingPath: (path: string[]) => void;
  setDeliveryMeta: (meta: Partial<DeliveryMetaState>) => void;
  selectDeliveryTariff: (tariffId: string) => void;
  calculateDelivery: (options?: { onlyType?: string }) => Promise<void>;
  handleAddressChange: (
    field: keyof ShippingAddressState,
    value: string,
  ) => void;
  validateStep: (step: number) => boolean;
  getStep1ValidationMessage: () => string | null;
  nextStep: () => void;
  prevStep: () => void;
  calculateSummary: () => {
    subtotal: number;
    shipping: number;
    total: number;
  };
  submitOrder: () => Promise<boolean>;
  resetOrderFlow: () => void;
}

const initialAddress: ShippingAddressState = {
  fullAddress: "",
  firstName: "",
  lastName: "",
  middleName: "",
  email: "",
  phone: "",
  city: "",
  postalCode: "",
  comment: "",
};

const initialDeliveryMeta: DeliveryMetaState = {
  tariffId: null,
  tariffName: null,
  price: 0,
  postOfficeCode: null,
  postOfficeAddress: null,
  estimatedTime: null,
};

export const useOrderStore = create<OrderStore>((set, get) => ({
  isLoading: false,
  isSubmitting: false,
  submitError: null,
  currentStep: 1,
  agreeToTerms: false,
  agreeToPersonalData: false,
  selectedPaymentType: "email_confirmation",
  selectedShippingPath: [],
  shippingAddress: initialAddress,
  deliveryMeta: initialDeliveryMeta,
  deliveryCalculation: initialDeliveryCalculation,
  createdOrder: null,

  setAgreeToTerms: (agree) => set({ agreeToTerms: agree, submitError: null }),
  setAgreeToPersonalData: (agree) => set({ agreeToPersonalData: agree, submitError: null }),

  setSelectedPaymentType: (paymentType) => {
    if (paymentType !== "email_confirmation") return;
    set({ selectedPaymentType: paymentType, submitError: null });
  },

  setSelectedShippingPath: (path) => {
    const resolved = resolveShippingLeaf(path);
    const leafPrice = resolved.leaf?.price ?? 0;
    const leafName =
      resolved.trail.length > 0
        ? resolved.trail.map((node) => node.name).join(" · ")
        : null;
    const isRussianPost = path[1] === "russian_post";
    const deliveryType = path[2];
    const prevMeta = get().deliveryMeta;
    const prevCalculation = get().deliveryCalculation;

    // Для Почты России стоимость и название тарифа берём из расчёта,
    // а не из статической конфигурации.
    const calculatedTariffs = isRussianPost
      ? getDeliveryTariffsForType(prevCalculation.tariffs, deliveryType)
      : [];
    const calculatedTariff = calculatedTariffs.find(
      (tariff) => tariff.object === prevMeta.tariffId,
    );
    const fallbackTariff = calculatedTariff ?? calculatedTariffs[0];

    set({
      selectedShippingPath: path,
      submitError: null,
      deliveryMeta: {
        tariffId: isRussianPost
          ? (fallbackTariff?.object ?? null)
          : resolved.isComplete
            ? (resolved.leaf?.id ?? null)
            : null,
        tariffName: isRussianPost
          ? fallbackTariff
            ? `Почта России · ${fallbackTariff.label}`
            : leafName
          : resolved.isComplete
            ? leafName
            : null,
        price: isRussianPost
          ? (fallbackTariff?.price ?? 0)
          : Number.isFinite(leafPrice)
            ? Math.max(0, leafPrice)
            : 0,
        estimatedTime: isRussianPost
          ? fallbackTariff
            ? formatDeliveryTerm(fallbackTariff.delivery)
            : null
          : resolved.isComplete
            ? (resolved.leaf?.time ?? null)
            : null,
        postOfficeCode: isRussianPost
          ? (prevMeta.postOfficeCode ?? null)
          : null,
        postOfficeAddress: isRussianPost
          ? (prevMeta.postOfficeAddress ?? null)
          : null,
      },
    });
  },

  selectDeliveryTariff: (tariffId) => {
    const state = get();
    const tariffs = getDeliveryTariffsForType(
      state.deliveryCalculation.tariffs,
      state.selectedShippingPath[2],
    );
    const tariff = tariffs.find((item) => item.object === tariffId);
    if (!tariff) return;

    set({
      submitError: null,
      deliveryMeta: {
        ...state.deliveryMeta,
        tariffId: tariff.object,
        tariffName: `Почта России · ${tariff.label}`,
        price: tariff.price,
        estimatedTime: formatDeliveryTerm(tariff.delivery),
      },
    });
  },

  setDeliveryMeta: (meta) =>
    set((state) => ({
      deliveryMeta: { ...state.deliveryMeta, ...meta },
    })),

  calculateDelivery: async (options) => {
    const state = get();
    const isRussianPost =
      state.selectedShippingPath[0] === "delivery" &&
      state.selectedShippingPath[1] === "russian_post";
    const postalCode = state.shippingAddress.postalCode.trim();

    if (!isRussianPost || !/^\d{6}$/.test(postalCode)) {
      set({ deliveryCalculation: initialDeliveryCalculation });
      return;
    }

    const deliveryType = options?.onlyType ?? state.selectedShippingPath[2];
    const cartItems = useCartStore.getState().cartItems;
    const availableItems = cartItems.filter(
      (item) => item.stock > 0 && !item.isOutOfStock,
    );
    const declaredValue = availableItems.reduce(
      (sum, item) => sum + item.price * item.cartQuantity,
      0,
    );

    set({
      deliveryCalculation: {
        status: "loading",
        tariffs: state.deliveryCalculation.tariffs,
        message: null,
        requestedFor: postalCode,
      },
    });

    const result = await calculateDeliveryTariffs({
      company: "russian_post",
      toIndex: postalCode,
      declaredValue,
      items: availableItems.map((item) => ({
        variantId: item.variantId,
        quantity: item.cartQuantity,
      })),
    });

    // За время запроса могли ввести другой индекс или сменить доставку.
    const latest = get();
    if (
      latest.shippingAddress.postalCode.trim() !== postalCode ||
      latest.selectedShippingPath[0] !== "delivery" ||
      latest.selectedShippingPath[1] !== "russian_post" ||
      latest.selectedShippingPath[2] !== deliveryType
    ) {
      return;
    }

    if (result.ok === false) {
      const errorMessage = result.message;
      set({
        deliveryCalculation: {
          status: "error",
          tariffs: [],
          message: errorMessage,
          requestedFor: postalCode,
        },
        deliveryMeta: {
          ...latest.deliveryMeta,
          tariffId: null,
          tariffName: null,
          price: 0,
          estimatedTime: null,
        },
      });
      return;
    }

    const typeTariffs = getDeliveryTariffsForType(result.data.tariffs, deliveryType);
    const selectedTariffId = latest.deliveryMeta.tariffId;
    const stillAvailable = typeTariffs.some(
      (tariff) => tariff.object === selectedTariffId,
    );
    const activeTariff = stillAvailable
      ? typeTariffs.find((tariff) => tariff.object === selectedTariffId)
      : typeTariffs[0];

    set({
      deliveryCalculation: {
        status: "ready",
        tariffs: result.data.tariffs,
        message: null,
        requestedFor: postalCode,
      },
      deliveryMeta: {
        ...latest.deliveryMeta,
        tariffId: activeTariff?.object ?? null,
        tariffName: activeTariff
          ? `Почта России · ${activeTariff.label}`
          : null,
        price: activeTariff?.price ?? 0,
        estimatedTime: activeTariff
          ? formatDeliveryTerm(activeTariff.delivery ?? result.data.delivery)
          : null,
      },
    });
  },

  handleAddressChange: (field, value) =>
    set((state) => ({
      submitError: null,
      shippingAddress: {
        ...state.shippingAddress,
        [field]: value,
      },
    })),

  getStep1ValidationMessage: () => {
    const { shippingAddress, selectedShippingPath, deliveryMeta } = get();
    const cartItems = useCartStore.getState().cartItems;
    return getStep1ValidationMessage({
      shippingAddress,
      selectedShippingPath,
      cartItems,
      deliveryMeta,
    });
  },

  validateStep: (step) => {
    const {
      shippingAddress,
      selectedShippingPath,
      selectedPaymentType,
      agreeToTerms,
      agreeToPersonalData,
      isSubmitting,
      deliveryMeta,
    } = get();
    const cartItems = useCartStore.getState().cartItems;

    return validateOrderStep(step, {
      shippingAddress,
      selectedShippingPath,
      selectedPaymentType,
      agreeToTerms,
      agreeToPersonalData,
      isSubmitting,
      cartItems,
      deliveryMeta,
    });
  },

  nextStep: () => {
    const { currentStep, validateStep } = get();
    if (validateStep(currentStep)) {
      set({
        currentStep: Math.min(currentStep + 1, 4),
        submitError: null,
      });
    }
  },

  prevStep: () => {
    const { currentStep } = get();
    set({
      currentStep: Math.max(currentStep - 1, 1),
      submitError: null,
    });
  },

  calculateSummary: () => {
    const { selectedShippingPath, deliveryMeta } = get();
    const { cartItems } = useCartStore.getState();
    return calculateOrderSummary({
      cartItems,
      selectedShippingPath,
      deliveryMeta,
    });
  },

  submitOrder: async () => {
    const state = get();
    if (!state.validateStep(3)) {
      return false;
    }

    const cartStore = useCartStore.getState();
    const availableItems = cartStore.cartItems.filter(
      (item) => item.stock > 0 && !item.isOutOfStock,
    );

    if (availableItems.length === 0) {
      set({ submitError: "Корзина пуста" });
      return false;
    }

    const shippingResolution = resolveShippingLeaf(state.selectedShippingPath);
    const deliveryMethod = state.selectedShippingPath[0] ?? "pickup";
    const deliveryCompany = state.selectedShippingPath[1] ?? null;
    const deliveryType =
      deliveryMethod === "pickup"
        ? "pickup"
        : (state.selectedShippingPath[2] ?? deliveryCompany ?? "delivery");

    const summary = state.calculateSummary();

    set({ isSubmitting: true, submitError: null });

    const result = await createOrder({
      customer: {
        firstName: state.shippingAddress.firstName.trim(),
        lastName: state.shippingAddress.lastName.trim(),
        middleName: state.shippingAddress.middleName.trim(),
        email: state.shippingAddress.email.trim(),
        phone: state.shippingAddress.phone.trim(),
        comment: state.shippingAddress.comment.trim(),
      },
      delivery: {
        method: deliveryMethod,
        company: deliveryCompany,
        type: deliveryType,
        tariffId:
          state.deliveryMeta.tariffId ?? shippingResolution.leaf?.id ?? null,
        tariffName:
          state.deliveryMeta.tariffName ??
          shippingResolution.leaf?.name ??
          null,
        address:
          deliveryMethod === "pickup"
            ? "Самовывоз: Брянская обл., Новозыбков"
            : deliveryCompany === "russian_post" &&
                deliveryType === "pickup_post_office"
              ? `Почта России, отделение: индекс ${state.shippingAddress.postalCode.trim()}, ${state.shippingAddress.fullAddress.trim()}`
              : state.shippingAddress.fullAddress.trim(),
        price: summary.shipping,
      },
      payment: {
        method: state.selectedPaymentType,
      },
      items: availableItems.map((item) => ({
        variantId: item.variantId,
        quantity: item.cartQuantity,
      })),
    });

    if (!result.ok) {
      if (result.status === 409) {
        await useCartStore.getState().fetchCartProducts();
      }
      set({
        isSubmitting: false,
        submitError: result.message || "Не удалось оформить заказ",
      });
      return false;
    }

    useCartStore.getState().clearCart();
    set({
      isSubmitting: false,
      submitError: null,
      createdOrder: result.data as CreatedOrderRecord,
      currentStep: 4,
      agreeToTerms: false,
      agreeToPersonalData: false,
    });
    return true;
  },

  resetOrderFlow: () =>
    set({
      currentStep: 1,
      agreeToTerms: false,
      agreeToPersonalData: false,
      isSubmitting: false,
      submitError: null,
      createdOrder: null,
      selectedPaymentType: "email_confirmation",
      selectedShippingPath: [],
      shippingAddress: initialAddress,
      deliveryMeta: initialDeliveryMeta,
      deliveryCalculation: initialDeliveryCalculation,
    }),
}));
