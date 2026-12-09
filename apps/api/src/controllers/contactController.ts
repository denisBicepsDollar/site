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

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Проверка обращения из формы «Связаться с нами».
 * Сообщение обязательно, а для ответа нужен email или телефон.
 */
export function validateContactMessage(payload: ContactMessagePayload):
  | { ok: true; values: { name: string | null; email: string | null; phone: string | null; message: string } }
  | { ok: false; error: ContactMessageValidationError } {
  const name = cleanString(payload.name);
  const email = cleanString(payload.email);
  const phone = cleanString(payload.phone);
  const message = cleanString(payload.message);

  const fields: Record<string, string> = {};

  if (name.length > 120) fields.name = "Имя слишком длинное (максимум 120 символов)";
  if (email.length > 254) fields.email = "Email слишком длинный (максимум 254 символа)";
  if (phone.length > 40) fields.phone = "Телефон слишком длинный (максимум 40 символов)";

  if (message.length > 5000) {
    fields.message = "Сообщение слишком длинное (максимум 5000 символов)";
  } else if (!message) {
    fields.message = "Напишите сообщение";
  } else if (message.length < 5) {
    fields.message = "Сообщение слишком короткое";
  }

  if (!email && !phone) {
    fields.contact = "Укажите email или телефон, чтобы мы могли ответить";
  }

  if (email && !fields.email && !EMAIL_RE.test(email)) {
    fields.email = "Укажите корректный email";
  }

  if (phone && !fields.phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      fields.phone = "Укажите корректный номер телефона";
    }
  }

  // Имя необязательно, но если указано — не короче двух символов.
  if (name && !fields.name && name.length < 2) {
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
