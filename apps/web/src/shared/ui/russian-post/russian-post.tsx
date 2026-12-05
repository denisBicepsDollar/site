"use client";

import { useEffect, useMemo, useRef } from "react";
import { AlertCircle, Check, MapPin, Loader2, Package, Truck } from "lucide-react";
import { Badge } from "@/shared/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardMedia,
  CardTitle,
} from "@/shared/ui/card";
import { Radio, RadioGroup } from "@/shared/ui/radio-group";
import {
  formatDeliveryTerm,
  getDeliveryTariffsForType,
  useOrderStore,
} from "@/entities/order";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { cn } from "@/siteplane/system/utils/cn";

export type RussianPostDeliveryType = "pickup_post_office" | "courier";

interface RussianPostProps {
  selectedType?: RussianPostDeliveryType;
}

const formatPrice = (price: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(price);

/**
 * Расчёт и выбор тарифа Почты России.
 * Цены и сроки приходят из API `/api/v1/delivery/tariffs` (tariff.pochta.ru),
 * индекс получателя берётся из подсказок DaData при вводе адреса.
 */
export function RussianPost({
  selectedType = "pickup_post_office",
}: RussianPostProps) {
  const shippingAddress = useOrderStore((state) => state.shippingAddress);
  const deliveryMeta = useOrderStore((state) => state.deliveryMeta);
  const deliveryCalculation = useOrderStore(
    (state) => state.deliveryCalculation,
  );
  const calculateDelivery = useOrderStore((state) => state.calculateDelivery);
  const selectDeliveryTariff = useOrderStore(
    (state) => state.selectDeliveryTariff,
  );
  const handleAddressChange = useOrderStore(
    (state) => state.handleAddressChange,
  );

  const postalCode = shippingAddress.postalCode.trim();
  const hasPostalCode = /^\d{6}$/.test(postalCode);

  const isCourier = selectedType === "courier";
  const tariffs = useMemo(
    () => getDeliveryTariffsForType(deliveryCalculation.tariffs, selectedType),
    [deliveryCalculation.tariffs, selectedType],
  );

  // Пересчитываем, когда известен индекс или когда переключили способ.
  const lastRequested = useRef<string | null>(null);
  useEffect(() => {
    const key = `${postalCode}:${selectedType}`;
    if (!hasPostalCode || lastRequested.current === key) return;
    lastRequested.current = key;
    void calculateDelivery({ onlyType: selectedType });
  }, [postalCode, hasPostalCode, selectedType, calculateDelivery]);

  const isStale =
    deliveryCalculation.requestedFor !== null &&
    deliveryCalculation.requestedFor !== postalCode;
  const isLoading =
    deliveryCalculation.status === "loading" || (hasPostalCode && isStale);
  const activeTariffId = deliveryMeta.tariffId;

  const Icon = isCourier ? Truck : Package;
  const title = isCourier
    ? "Курьер Почты России (EMS)"
    : "Доставка в отделение Почты России";

  return (
    <Card variant="inset" className="mt-3">
      <CardHeader>
        <CardMedia>
          <Icon aria-hidden="true" />
        </CardMedia>
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        <CardDescription className="text-xs">
          {hasPostalCode
            ? `Расчёт по индексу ${postalCode} и текущей корзине.`
            : "Выберите адрес в поле выше — нужен почтовый индекс получателя (6 цифр)."}
        </CardDescription>
        <CardAction>
          <Badge size="sm" variant="outline">
            Почта России
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {!hasPostalCode && (
          <Card density="compact" variant="subtle">
            <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
              <span className="flex items-start gap-2">
                <MapPin
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                Выберите адрес из подсказок — индекс подставится автоматически.
                Если подсказка его не вернула, укажите индекс вручную.
              </span>
              <Field className="max-w-52">
                <FieldLabel htmlFor="pochta-postal-code">
                  Индекс получателя
                </FieldLabel>
                <Input
                  id="pochta-postal-code"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  placeholder="101000"
                  value={shippingAddress.postalCode}
                  onChange={(event) =>
                    handleAddressChange(
                      "postalCode",
                      event.currentTarget.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                />
              </Field>
            </CardContent>
          </Card>
        )}

        {hasPostalCode && isLoading && (
          <div
            role="status"
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
            Считаем стоимость и сроки доставки…
          </div>
        )}

        {hasPostalCode &&
          !isLoading &&
          deliveryCalculation.status === "error" && (
            <Card variant="error" density="compact" role="alert">
              <CardContent className="flex items-start gap-2 text-xs">
                <AlertCircle
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                <span>
                  {deliveryCalculation.message ??
                    "Не удалось рассчитать доставку Почтой России."}
                </span>
              </CardContent>
            </Card>
          )}

        {hasPostalCode &&
          !isLoading &&
          deliveryCalculation.status === "ready" &&
          tariffs.length === 0 && (
            <Card density="compact" variant="subtle">
              <CardContent className="text-xs text-muted-foreground">
                Для этого адреса нет подходящего тарифа. Проверьте индекс или
                выберите другой способ доставки.
              </CardContent>
            </Card>
          )}

        {hasPostalCode && !isLoading && tariffs.length > 0 && (
          <RadioGroup
            value={activeTariffId ?? ""}
            onValueChange={(value) => selectDeliveryTariff(String(value))}
            className="flex flex-col gap-2"
          >
            {tariffs.map((tariff) => {
              const isSelected = activeTariffId === tariff.object;
              const term = formatDeliveryTerm(tariff.delivery);
              return (
                <Card
                  key={tariff.object}
                  render={<label htmlFor={`pochta-tariff-${tariff.object}`} />}
                  density="compact"
                  className={cn(
                    "w-full cursor-pointer transition-[box-shadow]",
                    isSelected
                      ? "ring-2 ring-forest"
                      : "hover:ring-1 hover:ring-forest/30",
                  )}
                >
                  <CardHeader>
                    <CardMedia className="min-h-5">
                      <Radio
                        id={`pochta-tariff-${tariff.object}`}
                        value={tariff.object}
                      />
                    </CardMedia>
                    <CardTitle className="flex items-center gap-2 text-sm font-medium leading-5">
                      {tariff.label}
                      {isSelected && (
                        <Badge size="sm" variant="accent" className="gap-1">
                          <Check className="size-3" aria-hidden="true" />
                          Выбрано
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {term || "Срок доставки уточняется"}
                    </CardDescription>
                    <CardAction>
                      <span className="text-sm font-semibold whitespace-nowrap text-forest">
                        {formatPrice(tariff.price)}
                      </span>
                    </CardAction>
                  </CardHeader>
                </Card>
              );
            })}
          </RadioGroup>
        )}
      </CardContent>
    </Card>
  );
}
