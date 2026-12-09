"use client";

import { useEffect, useRef, useState } from "react";
import { AddressSuggestions } from "react-dadata";
import "react-dadata/dist/react-dadata.css";
import "./delivery-address.css";
import { useOrderStore } from "@/entities/order";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";

const DADATA_TOKEN = process.env.NEXT_PUBLIC_DADATA_TOKEN || "";

export function DeliveryAddress() {
  const suggestionsRef = useRef<AddressSuggestions | null>(null);
  const shippingAddress = useOrderStore((state) => state.shippingAddress);
  const handleAddressChange = useOrderStore(
    (state) => state.handleAddressChange,
  );
  const lastSyncedAddressRef = useRef(shippingAddress.fullAddress);
  const [touched, setTouched] = useState(false);

  // Sync input only when address changed externally (e.g. order reset).
  useEffect(() => {
    if (shippingAddress.fullAddress === lastSyncedAddressRef.current) {
      return;
    }
    lastSyncedAddressRef.current = shippingAddress.fullAddress;
    const instance = suggestionsRef.current;
    if (instance && instance.state.query !== shippingAddress.fullAddress) {
      instance.setInputValue(shippingAddress.fullAddress);
    }
  }, [shippingAddress.fullAddress]);

  const showAddressError =
    touched && shippingAddress.fullAddress.trim().length < 3;

  return (
    <Field className="mt-3 w-full" requiredIndicator>
      <FieldLabel htmlFor="address">
        Введите населённый пункт и адрес доставки
      </FieldLabel>

      <div
        className="sp-dadata-field"
        data-invalid={showAddressError ? "true" : undefined}
      >
        {!DADATA_TOKEN ? (
          <Input
            id="address"
            name="address"
            required
            autoComplete="street-address"
            placeholder="Например: г Москва, ул Тверская, д 1"
            aria-invalid={showAddressError || undefined}
            value={shippingAddress.fullAddress}
            onBlur={() => setTouched(true)}
            onChange={(event) => {
              handleAddressChange("fullAddress", event.currentTarget.value);
              handleAddressChange("postalCode", "");
            }}
          />
        ) : <AddressSuggestions
          ref={suggestionsRef}
          token={DADATA_TOKEN}
          defaultQuery={shippingAddress.fullAddress}
          inputProps={{
            id: "address",
            name: "address",
            required: true,
            autoComplete: "street-address",
            placeholder: "Например: г Москва, ул Тверская, д 1",
            "aria-invalid": showAddressError || undefined,
            onBlur: () => setTouched(true),
            onChange: (event) => {
              const nextValue = event.currentTarget.value;
              lastSyncedAddressRef.current = nextValue;
              handleAddressChange("fullAddress", nextValue);
              handleAddressChange("postalCode", "");
            },
          }}
          onChange={(suggestion) => {
            const nextValue = suggestion?.value ?? "";
            lastSyncedAddressRef.current = nextValue;
            if (nextValue) {
              handleAddressChange("fullAddress", nextValue);
            }
            if (suggestion?.data?.city || suggestion?.data?.settlement) {
              handleAddressChange(
                "city",
                suggestion.data.city || suggestion.data.settlement || "",
              );
            }
            if (suggestion?.data?.postal_code) {
              handleAddressChange("postalCode", suggestion.data.postal_code);
            }
          }}
        />}
      </div>

      <Field className="mt-3">
        <FieldLabel htmlFor="delivery-postal-code">Почтовый индекс</FieldLabel>
        <Input
          id="delivery-postal-code"
          name="postalCode"
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={6}
          placeholder="Например: 123456"
          value={shippingAddress.postalCode}
          onChange={(event) => handleAddressChange("postalCode", event.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
        />
      </Field>

      {showAddressError && (
        <p className="text-xs text-[var(--sp-rw-fg-destructive)]">
          Укажите полный адрес доставки (минимум 3 символа) или выберите подсказку.
        </p>
      )}
    </Field>
  );
}
