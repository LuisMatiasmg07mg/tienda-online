"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav() {
  const path = usePathname();
  const links = [{ href: "/admin", label: "Pedidos" }, { href: "/admin/productos", label: "Productos y stock" }];
  return (
    <nav className="nav" aria-label="Panel" style={{ display: "flex" }}>
      {links.map((l) => (
        <Link key={l.href} href={l.href} aria-current={(l.href === "/admin" ? path === "/admin" || path.startsWith("/admin/pedidos") : path.startsWith(l.href)) ? "page" : undefined}>{l.label}</Link>
      ))}
    </nav>
  );
}
