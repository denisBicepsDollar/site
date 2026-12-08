"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Leaf, Menu, ShoppingBag, X } from "lucide-react";
import { MobileMenu } from "./mobile-menu";
import { CardDropdown } from "@/features/cart-dropdown";
import { useCartStore } from "@/entities/cart";
import { NavLinks } from "./nav-links";
import { Button } from "@/shared/ui/button";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const cartItems = useCartStore((state) => state.cartItems);
  const cartStorage = useCartStore((state) => state.cartStorage);
  const initCart = useCartStore((state) => state.initCart);

  useEffect(() => {
    setIsMounted(true); // Компонент успешно загрузился в браузере
    initCart();
  }, [initCart]);

  const totalBadgeCount =
    cartItems.length > 0
      ? cartItems.reduce((acc, item) => acc + item.cartQuantity, 0)
      : cartStorage.reduce((acc, item) => acc + item.cartQuantity, 0);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
      <header className="relative z-40 lg:fixed lg:inset-x-0 lg:top-0">
        <div
          className={`transition-all duration-500 border-b border-forest/10 bg-cream/90 shadow-[0_10px_40px_-20px_rgba(20,38,27,0.35)] backdrop-blur-xl`}
        >
          <div className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between gap-2 px-3 min-[320px]:px-5 md:px-10">
            <Link href="/" className="group flex min-w-0 items-center gap-1.5 min-[320px]:gap-2.5">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full bg-forest text-cream transition-transform duration-500 sm:size-10"
              >
                <Leaf className="size-5" strokeWidth={1.8} />
              </span>
              <span className="font-display text-[19px] min-[320px]:text-[22px] font-semibold leading-none tracking-tight sm:text-[26px]">
                Зеленые усы
              </span>
            </Link>

            <Suspense fallback={null}>
              <NavLinks />
            </Suspense>

            <div className="flex shrink-0 items-center gap-1 min-[320px]:gap-3 md:gap-5">
              <div className="relative group">
                <Button
                  variant="accent"
                  shape="pill"
                  size="xl"
                  render={
                    <Link href="/cart" aria-label="Корзина">
                      <ShoppingBag />
                      <span className="hidden min-[420px]:inline">Корзина</span>
                      <AnimatePresence mode="popLayout">
                        {isMounted && totalBadgeCount > 0 && (
                          <motion.span
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.4, opacity: 0 }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 22,
                            }}
                            className="grid size-[22px] place-items-center rounded-full bg-clay text-[11px] font-bold transition-colors group-hover:bg-cream group-hover:text-forest"
                          >
                            {totalBadgeCount}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </Link>
                  }
                />

                <div
                  className="absolute right-0 top-full z-50 pt-3 opacity-0 translate-y-2 pointer-events-none transition-all duration-300 ease-out group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto hidden lg:block"
                >
                  <div className="rounded-lg bg-white p-4 text-black shadow-lg">
                    <CardDropdown />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
                aria-expanded={menuOpen}
                className="grid size-11 place-items-center rounded-full border border-forest/15 text-forest transition-colors hover:bg-forest hover:text-cream lg:hidden"
              >
                {menuOpen ? (
                  <X className="size-5" />
                ) : (
                  <Menu className="size-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* mobile menu */}
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
