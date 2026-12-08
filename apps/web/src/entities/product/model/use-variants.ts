"use client";

import { useMemo } from "react";
import type { ProductVariant } from "./types";

import { sortVariants } from "../lib/sort-variants";
export { sortVariants } from "../lib/sort-variants";

export function useVariants(variants: ProductVariant[] = []) {
  const sortedVariants = useMemo(() => sortVariants(variants), [variants]);
  return { sortedVariants };
}
