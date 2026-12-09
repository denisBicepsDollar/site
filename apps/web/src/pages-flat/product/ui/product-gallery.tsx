"use client";

import { Dialog } from "@base-ui/react/dialog";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ImageOff, Loader2, Maximize2, X } from "lucide-react";
import { useRef, useState } from "react";
import { Reveal } from "@/shared/ui/reveal";
import { DEFAULT_PRODUCT_IMAGE } from "./product-gallery-images";

const DEFAULT_IMAGE = DEFAULT_PRODUCT_IMAGE;

/** Storefront adaptation of the admin photo viewer: full screen, thumbnails,
 * circular navigation, keyboard and swipe controls, without editing actions. */
export function ProductGallery({
  name, badge, images, activeImage, onSelectImage,
}: {
  name: string;
  badge?: string | null;
  images: string[];
  activeImage: string;
  onSelectImage: (src: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [imageState, setImageState] = useState<{src: string; status: "loading" | "ready" | "error"}>({src: "", status: "loading"});
  const touchStart = useRef<{x: number; y: number} | null>(null);
  const index = Math.max(0, images.indexOf(activeImage));
  const current = images[index] ?? DEFAULT_IMAGE;
  const status = imageState.src === current ? imageState.status : "loading";
  const canNavigate = images.length > 1;
  const step = (direction: number) => {
    if (!canNavigate) return;
    onSelectImage(images[(index + direction + images.length) % images.length]);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Reveal className="mx-auto w-full max-w-lg lg:sticky lg:top-32 lg:self-start">
        <div className="relative overflow-hidden rounded-[28px] bg-parchment shadow-[0_60px_80px_-55px_rgba(20,38,27,0.5)]">
          <Dialog.Trigger
            type="button"
            aria-label={`Увеличить фото товара ${name}`}
            className="group relative block aspect-[3/4] w-full cursor-pointer overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-forest"
          >
            <motion.img
              key={activeImage}
              src={activeImage || DEFAULT_IMAGE}
              alt={name}
              onError={(event) => {
                if (!event.currentTarget.src.endsWith(DEFAULT_IMAGE)) event.currentTarget.src = DEFAULT_IMAGE;
              }}
              initial={{ opacity: 0, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span aria-hidden="true" className="absolute bottom-4 right-4 rounded-full bg-white/90 p-3 text-forest shadow transition group-hover:bg-white">
              <Maximize2 className="size-5" />
            </span>
          </Dialog.Trigger>
          {badge && (
            <span className="pointer-events-none absolute left-5 top-5 rounded-full bg-clay px-4 py-2 text-[11px] font-bold uppercase [0.16em] text-cream">
              {badge}
            </span>
          )}
        </div>
        {images.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-3">
            {images.map((src, imageIndex) => (
              <button key={src} type="button" onClick={() => onSelectImage(src)}
                aria-label={`Фото ${imageIndex + 1}`} aria-pressed={activeImage === src}
                className={`size-16 overflow-hidden rounded-xl border-2 transition-all ${activeImage === src ? "border-forest ring-2 ring-forest/20" : "border-transparent opacity-70 hover:opacity-100"}`}>
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </Reveal>

      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[100] bg-black/50" />
        <Dialog.Popup
          className="fixed inset-0 z-[101] flex h-[100dvh] flex-col bg-white text-ink outline-none md:flex-row"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              step(event.key === "ArrowLeft" ? -1 : 1);
            }
          }}
        >
          <Dialog.Title className="sr-only">Просмотр фото товара {name}</Dialog.Title>
          {canNavigate && (
            <aside aria-label="Все фотографии" className="order-2 flex shrink-0 gap-2 overflow-x-auto border-t border-forest/10 p-3 md:order-1 md:w-32 md:flex-col md:overflow-y-auto md:border-r md:border-t-0">
              {images.map((src, imageIndex) => (
                <button key={src} type="button" onClick={() => onSelectImage(src)}
                  aria-label={`Открыть фото ${imageIndex + 1}`} aria-current={index === imageIndex ? "true" : undefined}
                  className={`size-16 shrink-0 overflow-hidden rounded-xl border-2 md:size-24 ${index === imageIndex ? "border-forest ring-2 ring-forest/20" : "border-transparent opacity-70 hover:opacity-100"}`}>
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </aside>
          )}
          <div className="order-1 flex min-h-0 min-w-0 flex-1 flex-col p-3 md:order-2 md:p-4">
            <header className="flex shrink-0 items-center justify-between gap-4 pb-2">
              <span aria-live="polite" className="text-sm font-medium tabular-nums text-ink/70">{index + 1} / {images.length}</span>
              <Dialog.Close aria-label="Закрыть просмотр" className="grid size-11 place-items-center rounded-full bg-forest text-cream transition hover:bg-forest/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
            </header>
            <div className="relative flex min-h-0 flex-1 items-center justify-center"
              onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
              onTouchStart={(event) => { const touch = event.changedTouches[0]; touchStart.current = touch ? {x: touch.clientX, y: touch.clientY} : null; }}
              onTouchEnd={(event) => {
                const start = touchStart.current;
                touchStart.current = null;
                const touch = event.changedTouches[0];
                if (!start || !touch) return;
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy)) step(dx > 0 ? -1 : 1);
              }}>
              {canNavigate && <button type="button" aria-label="Предыдущее фото" onClick={() => step(-1)} className="absolute left-0 z-10 grid size-11 place-items-center rounded-full bg-white/90 text-forest shadow hover:bg-parchment"><ChevronLeft aria-hidden="true" /></button>}
              {status === "error" ? (
                <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-parchment p-8 text-ink/70"><ImageOff className="size-8" /><p>Не удалось загрузить фото</p></div>
              ) : (
                <>
                  {status === "loading" && <Loader2 aria-label="Загрузка фото" className="pointer-events-none absolute size-8 animate-spin text-forest/60" />}
                  <div className="pointer-events-none absolute inset-y-0 left-12 right-12 flex min-h-0 min-w-0 items-center justify-center overflow-hidden">
                    <img key={current} src={current} alt={`${name} — фото ${index + 1}`} draggable={false}
                      onLoad={() => setImageState({src: current, status: "ready"})}
                      onError={() => setImageState({src: current, status: "error"})}
                      className="pointer-events-auto h-auto max-h-full w-auto max-w-full select-none rounded-[18px] object-contain shadow-2xl" />
                  </div>
                </>
              )}
              {canNavigate && <button type="button" aria-label="Следующее фото" onClick={() => step(1)} className="absolute right-0 z-10 grid size-11 place-items-center rounded-full bg-white/90 text-forest shadow hover:bg-parchment"><ChevronRight aria-hidden="true" /></button>}
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
