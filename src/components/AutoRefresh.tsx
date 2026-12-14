"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Mientras se espera la confirmación del pago, vuelve a pedir la página cada pocos segundos (hasta un minuto). */
export function AutoRefresh({ every = 4000, max = 15 }: { every?: number; max?: number }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => { if (++n > max) clearInterval(id); else router.refresh(); }, every);
    return () => clearInterval(id);
  }, [router, every, max]);
  return null;
}
