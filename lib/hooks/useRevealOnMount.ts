"use client";
import { useEffect, useRef } from "react";

/** Lleva el elemento a la vista al habilitarse y cada vez que cambia `resetKey` */
export function useRevealOnMount<T extends HTMLElement>(enabled: boolean, resetKey?: string | number) {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!enabled) return;
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [enabled, resetKey]);

  return ref;
}
