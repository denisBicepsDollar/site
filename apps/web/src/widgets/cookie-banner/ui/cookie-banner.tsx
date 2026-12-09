"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/button";

const STORAGE_KEY = "cookie-notice-accepted";

export function CookieBanner() {
  // Start hidden on both server and client to avoid a hydration mismatch.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(STORAGE_KEY) !== "yes");
    } catch {
      setVisible(true);
    }
  }, []);

  const accept = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "yes");
    } catch {
      // If storage is blocked, dismiss for this page session only.
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <section
      aria-label="Уведомление об использовании файлов cookie"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-3xl overflow-y-auto rounded-xl border border-forest/15 bg-cream p-4 text-ink shadow-xl sm:inset-x-5 sm:bottom-5 sm:p-5"
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm leading-relaxed">
          Мы используем файлы cookie и сервис Яндекс.Метрика для корректной работы
          корзины и анализа посещаемости сайта. Продолжая пользоваться сайтом,
          вы соглашаетесь с этим. Подробнее — в{" "}
          <Link href="/privacy" className="font-medium text-forest underline underline-offset-2 hover:text-clay">
            Политике конфиденциальности
          </Link>.
        </p>
        <Button type="button" variant="accent" onClick={accept} className="w-full shrink-0 sm:w-auto">
          Принять
        </Button>
      </div>
    </section>
  );
}
