"use client";

import { useState } from "react";
import Link from "next/link";
import { Checkbox } from "@/shared/ui/checkbox";
import { Label } from "@/shared/ui/label";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Field, FieldLabel } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { sendContactMessage } from "@/shared/api";
import { ContactScreen } from "./contact-screen";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ContactFormState {
  name: string;
  email: string;
  phone: string;
  message: string;
}

const initialForm: ContactFormState = {
  name: "",
  email: "",
  phone: "",
  message: "",
};

type FormStatus =
  | { type: "idle" }
  | { type: "sending" }
  | { type: "success"; id: number }
  | { type: "error"; message: string };

export function ContactPageContent() {
  const [form, setForm] = useState<ContactFormState>(initialForm);
  const [agreeToPersonalData, setAgreeToPersonalData] = useState(false);
  const [status, setStatus] = useState<FormStatus>({ type: "idle" });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateField = (field: keyof ContactFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field] && !prev.contact) return prev;
      const next = { ...prev };
      delete next[field];
      delete next.contact;
      return next;
    });
    if (status.type === "error" || status.type === "success") {
      setStatus({ type: "idle" });
    }
  };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const email = form.email.trim();
    const phone = form.phone.trim();
    const message = form.message.trim();

    if (!message) {
      errors.message = "Напишите сообщение";
    } else if (message.length < 5) {
      errors.message = "Сообщение слишком короткое";
    }

    if (!email && !phone) {
      errors.contact = "Укажите email или телефон, чтобы мы могли ответить";
    }
    if (email && !EMAIL_RE.test(email)) {
      errors.email = "Некорректный email";
    }
    if (phone && phone.replace(/\D/g, "").length < 10) {
      errors.phone = "Минимум 10 цифр номера";
    }
    if (form.name.trim() && form.name.trim().length < 2) {
      errors.name = "Минимум 2 символа";
    }

    if (!agreeToPersonalData) {
      errors.consent = "Необходимо согласие на обработку персональных данных";
    }

    return errors;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status.type === "sending") return;

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setStatus({ type: "error", message: Object.values(errors)[0] });
      return;
    }

    setStatus({ type: "sending" });

    const result = await sendContactMessage({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      message: form.message.trim(),
    });

    if (result.ok === false) {
      if (result.fields) {
        setFieldErrors(result.fields);
      }
      setStatus({ type: "error", message: result.message });
      return;
    }

    setStatus({ type: "success", id: result.data.id });
    setForm(initialForm);
    setAgreeToPersonalData(false);
    setFieldErrors({});
  };

  const isSending = status.type === "sending";

  return (
    <main className="w-full py-6 md:py-10">
      <ContactScreen
        title="Связаться с нами"
        description="Ответим на вопросы по наличию, подбору растений и условиям доставки. Самовывоз в Новозыбкове, отправка по всей России Почтой России и СДЭК."
        className=""
        formSectionClassName=""
        contactInfo={[
          {
            icon: "mail",
            label: "Email",
            value: "info@zelenyeusy.ru",
          },
          {
            icon: "map",
            label: "Адрес и режим работы",
            value: "Брянская обл., г. Новозыбков · Пн–Вс 10:00–20:00",
            className: "md:col-span-2",
          },
        ]}
      >
        <form
          className="w-full space-y-4"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSending}
        >
          {status.type === "success" && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700"
            >
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                Сообщение отправлено
                {status.id > 0 ? ` (№${status.id})` : ""}. Мы ответим на
                указанный контакт в течение рабочего дня.
              </span>
            </div>
          )}

          {status.type === "error" && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-600"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{status.message}</span>
            </div>
          )}

          <Field>
            <FieldLabel htmlFor="contact-name">Имя</FieldLabel>
            <Input
              id="contact-name"
              maxLength={120}
              disabled={isSending}
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Ваше имя"
              value={form.name}
              aria-invalid={Boolean(fieldErrors.name) || undefined}
              onChange={(event) => updateField("name", event.currentTarget.value)}
            />
            {fieldErrors.name && (
              <p className="text-xs text-[var(--sp-rw-fg-destructive)]">
                {fieldErrors.name}
              </p>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="contact-email">Email</FieldLabel>
            <Input
              id="contact-email"
              maxLength={254}
              disabled={isSending}
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.ru"
              value={form.email}
              aria-invalid={Boolean(fieldErrors.email || fieldErrors.contact) || undefined}
              onChange={(event) => updateField("email", event.currentTarget.value)}
            />
            {(fieldErrors.email || fieldErrors.contact) && (
              <p className="text-xs text-[var(--sp-rw-fg-destructive)]">
                {fieldErrors.email || fieldErrors.contact}
              </p>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="contact-phone">Телефон</FieldLabel>
            <Input
              id="contact-phone"
              maxLength={40}
              disabled={isSending}
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="+7 (999) 123-45-67"
              value={form.phone}
              aria-invalid={Boolean(fieldErrors.phone || fieldErrors.contact) || undefined}
              onChange={(event) => updateField("phone", event.currentTarget.value)}
            />
            {fieldErrors.phone && (
              <p className="text-xs text-[var(--sp-rw-fg-destructive)]">
                {fieldErrors.phone}
              </p>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="contact-message">Сообщение</FieldLabel>
            <Textarea
              id="contact-message"
              maxLength={5000}
              disabled={isSending}
              name="message"
              placeholder="Напишите, какое растение ищете или задайте вопрос..."
              value={form.message}
              aria-invalid={Boolean(fieldErrors.message) || undefined}
              onChange={(event) => updateField("message", event.currentTarget.value)}
            />
            {fieldErrors.message && (
              <p className="text-xs text-[var(--sp-rw-fg-destructive)]">
                {fieldErrors.message}
              </p>
            )}
          </Field>

          <div className="flex items-start gap-3">
            <Checkbox
              id="contact-consent"
              aria-labelledby="contact-consent-text"
              checked={agreeToPersonalData}
              disabled={isSending}
              required
              aria-invalid={Boolean(fieldErrors.consent) || undefined}
              aria-describedby={fieldErrors.consent ? "contact-consent-error" : undefined}
              onCheckedChange={(checked) => {
                setAgreeToPersonalData(checked === true);
                if (checked === true) {
                  setFieldErrors((previous) => {
                    const next = { ...previous };
                    delete next.consent;
                    return next;
                  });
                  if (status.type === "error") setStatus({ type: "idle" });
                }
              }}
            />
            <span id="contact-consent-text" className="text-sm leading-relaxed">
              <Label htmlFor="contact-consent" className="cursor-pointer">Я даю</Label>{" "}
              <Link href="/consent" target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline underline-offset-2 hover:text-clay">Согласие на обработку персональных данных</Link>{" "}
              и ознакомлен с{" "}
              <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-forest underline underline-offset-2 hover:text-clay">Политикой конфиденциальности</Link>
            </span>
          </div>
          {fieldErrors.consent && (
            <p id="contact-consent-error" className="text-xs text-[var(--sp-rw-fg-destructive)]">{fieldErrors.consent}</p>
          )}

          <Button
            className="w-full"
            type="submit"
            variant="accent"
            disabled={isSending}
          >
            {isSending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Send aria-hidden="true" className="size-4" />
            )}
            {isSending ? "Отправляем…" : "Отправить сообщение"}
          </Button>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Если форма не работает, напишите нам на{" "}
            <a
              className="font-medium text-forest underline underline-offset-2"
              href="mailto:info@zelenyeusy.ru"
            >
              info@zelenyeusy.ru
            </a>
            .
          </p>
        </form>
      </ContactScreen>
    </main>
  );
}
