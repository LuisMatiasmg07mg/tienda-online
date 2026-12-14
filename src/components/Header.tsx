"use client";

import { ShoppingBag, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "./cart";

export function Logo() {
  return (
    <Link href="/" className="logo">
      <span className="logo-mark" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><ellipse cx="12" cy="12" rx="6.5" ry="9" transform="rotate(30 12 12)" /><path d="M8.5 5.5c2.5 3 4.5 9 7 13" /></svg>
      </span>
      Tostaduría Brava
    </Link>
  );
}

export function Header({ userName }: { userName: string | null }) {
  const cart = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [bump, setBump] = useState(false);
  const prev = useRef(cart.count);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (cart.count > prev.current) { setBump(true); const t = setTimeout(() => setBump(false), 350); prev.current = cart.count; return () => clearTimeout(t); }
    prev.current = cart.count;
  }, [cart.count]);

  return (
    <header className="header" data-scrolled={scrolled}>
      <div className="wrap header-inner">
        <Logo />
        <nav className="nav" aria-label="Principal">
          <Link href="/#cafe">Café</Link>
          <Link href="/#accesorios">Accesorios</Link>
          <Link href="/#como-comprar">Cómo comprar</Link>
        </nav>
        <div className="header-actions">
          <Link href="/cuenta" className="icon-btn">
            <User size={20} aria-hidden /><span className="account-label">{userName ? userName.split(" ")[0] : "Ingresar"}</span>
            {!userName && <span className="sr-only">a tu cuenta</span>}
          </Link>
          <button type="button" className="icon-btn" onClick={() => cart.setOpen(true)} aria-label={`Abrir carrito, ${cart.count} productos`}>
            <ShoppingBag size={20} aria-hidden />
            {cart.count > 0 && <span className="cart-count" data-bump={bump}>{cart.count}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}
