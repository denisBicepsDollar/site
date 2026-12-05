import type { Request, Response } from "express";
import { desc } from "drizzle-orm";
import db from "@/db/index";
import { messagesInMessages } from "@drizzle/schema";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactMessagePayload {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}

export interface ContactMessageValidationError {
  code: "VALIDATION_ERROR";
  message: string;
  fields: Record<string, string>;
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Проверка обращения из формы «Связаться с нами».
 * Сообщение обязательно, а для ответа нужен email или телефон.
 */
export function validateContactMessage(payload: ContactMessagePayload):
  | { ok: true; values: { name: string | null; email: string | null; phone: string | null; message: string } }
  | { ok: false; error: ContactMessageValidationError } {
  const name = cleanString(payload.name, 120);
  const email = cleanString(payload.email, 254);
  const phone = cleanString(payload.phone, 40);
  const message = cleanString(payload.message, 5000);

  const fields: Record<string, string> = {};

  if (!message) {
    fields.message = "Напишите сообщение";
  } else if (message.length < 5) {
    fields.message = "Сообщение слишком короткое";
  }

  if (!email && !phone) {
    fields.contact = "Укажите email или телефон, чтобы мы могли ответить";
  }

  if (email && !EMAIL_RE.test(email)) {
    fields.email = "Укажите корректный email";
  }

  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      fields.phone = "Укажите корректный номер телефона";
    }
  }

  // Имя необязательно, но если указано — не короче двух символов.
  if (name && name.length < 2) {
    fields.name = "Укажите имя (минимум 2 символа)";
  }

  if (Object.keys(fields).length > 0) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: Object.values(fields)[0] ?? "Проверьте данные обращения",
        fields,
      },
    };
  }

  return {
    ok: true,
    values: {
      name: name || null,
      email: email || null,
      phone: phone || null,
      message,
    },
  };
}

export async function listAdmin(_req: Request, res: Response) {
  const rows = await db
    .select({
      id: messagesInMessages.id,
      name: messagesInMessages.name,
      email: messagesInMessages.email,
      phone: messagesInMessages.phone,
      message: messagesInMessages.message,
      createdAt: messagesInMessages.createdAt,
    })
    .from(messagesInMessages)
    .orderBy(desc(messagesInMessages.createdAt), desc(messagesInMessages.id));

  return res.status(200).json({ data: rows });
}

export async function create(req: Request, res: Response) {
  const validated = validateContactMessage((req.body ?? {}) as ContactMessagePayload);

  if (validated.ok === false) {
    return res.status(400).json(validated.error);
  }

  const [contact] = await db
    .insert(messagesInMessages)
    .values(validated.values)
    .returning({
      id: messagesInMessages.id,
      createdAt: messagesInMessages.createdAt,
    });

  return res.status(201).json({ status: "ok", data: contact });
}
