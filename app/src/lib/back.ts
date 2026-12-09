import { useEffect, useRef } from "react";

// Tombol kembali Android: menutup layar/lembar teratas dulu, baru keluar dari aplikasi.
const stack: (() => void)[] = [];
export const popBack = () => { const f = stack.pop(); if (f) { f(); return true; } return false; };

export function useBack(active: boolean, fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const h = () => ref.current();
    stack.push(h);
    return () => { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); };
  }, [active]);
}
