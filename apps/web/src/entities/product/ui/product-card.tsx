"use client";
import { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { formatPrice } from "@/shared/lib";
import { Card, CardContent, CardHeader, CardMedia } from "@/shared/ui/card";
import { CardTitle } from "@site/ui/card";
import { Badge } from "@site/ui/badge";

const badgeStyle = {
  Хит: "bg-clay text-cream",
  Новинка: "bg-leaf text-cream",
  Выгода: "bg-forest text-cream",
};

export function ProductCard({ product, compactOnMobile = false }) {
  const [liked, setLiked] = useState(false);

  return (
    <Card className="group min-w-0 overflow-hidden border-ink/5 bg-cream/30 transition-shadow duration-300">
      <CardHeader className="relative block p-0">
        {/* Тег / Бейдж */}
        {/*{product.tags?.[0] && (
          <Badge
            shape="pill"
            className={`pointer-events-none absolute left-3.5 top-3.5 z-10 rounded-full px-3 py-1 text-[10px] font-bold uppercase [0.14em] shadow-sm ${
              badgeStyle[product.tags[0]] ||
              badgeStyle[product.badge] ||
              "bg-forest text-cream"
            }`}
          >
            {product.tags[0]}
          </Badge>
        )}*/}
        {/* Кнопка "В избранное"  */}
        {/*<button
          onClick={() => setLiked((v) => !v)}
          aria-label="В избранное"
          className={`absolute right-3.5 top-3.5 z-10 grid size-9 place-items-center rounded-full backdrop-blur-md transition-all duration-300 ${
            liked
              ? "bg-clay text-cream shadow-md"
              : "bg-cream/80 text-forest opacity-0 group-hover:opacity-100 hover:bg-cream max-lg:opacity-100"
          }`}
        >
          <Heart
            className={`size-4 ${liked ? "fill-current" : ""}`}
            strokeWidth={2}
          />
        </button>*/}
        {/* Изображение товара */}
        <CardMedia
          render={
            <Link
              href={`/product/${encodeURIComponent(String(product.slug || product.id))}`}
              aria-label={product.name}
              className={`block w-full overflow-hidden ${compactOnMobile ? "aspect-square sm:aspect-[4/5]" : "aspect-[4/5]"}`}
            >
              <img
                src={product.previewImage || "/default-image.png"}
                alt={product.name}
                loading="lazy"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.src.endsWith("/default-image.png")) {
                    img.src = "/default-image.png";
                  }
                }}
                className="h-full w-full object-cover transition-transform duration-[700ms] ease-[cubic-bezier(0.25,1,0.5,1)] group-hover:scale-105"
              />
            </Link>
          }
        />
      </CardHeader>

      <CardContent className={`flex min-w-0 flex-col flex-grow justify-between ${compactOnMobile ? "p-2.5 sm:p-4" : "p-4"}`}>
        {/* Приглушенное название товара */}
        <Link
          href={`/product/${encodeURIComponent(String(product.slug || product.id))}`}
          className={`group/title block ${compactOnMobile ? "mb-2 sm:mb-3" : "mb-3"}`}
        >
          <h3 className={`line-clamp-2 font-medium leading-snug text-ink/60 transition-colors group-hover/title:text-ink ${compactOnMobile ? "text-[13px] sm:text-sm" : "text-sm"}`}>
            {product.name}
          </h3>
        </Link>

        {/* Нижний блок: Цена + Остаток (АКЦЕНТ) */}
        <div className="pt-2 border-t border-ink/5">
          {/* Остаток товара (Индикатор/Бейдж) */}
          <div className="mb-1.5 flex items-center gap-1.5">
            {Number(product.stock ?? 0) > 0 ? (
              <>
                <span className="size-1.5 rounded-full bg-clay animate-pulse" />
                <span className="min-w-0 truncate whitespace-nowrap text-[10px] font-bold uppercase text-clay sm:text-[11px]" aria-label={`Осталось ${product.stock} единиц`}>
                  Осталось {product.stock}<span className="hidden sm:inline"> ед.</span>
                </span>
              </>
            ) : (
              <>
                <span className="size-1.5 rounded-full bg-ink/30" />
                <span className="text-[11px] font-bold text-ink/45 uppercase">
                  Нет в наличии
                </span>
              </>
            )}
          </div>

          {/* Цены */}
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className={`font-bold text-forest ${compactOnMobile ? "text-base sm:text-xl" : "text-xl"}`}>
              {formatPrice(product.price)}
            </span>
            {Number(product.oldPrice) > Number(product.price || 0) && (
              <span className="text-xs font-semibold text-ink/35 line-through">
                {formatPrice(product.oldPrice)}
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
