import Link from "next/link";
import { AdminLogout } from "@/components/AdminActions";
import { AdminNav } from "@/components/AdminNav";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Panel", template: "%s · Panel · Tostaduría Brava" }, robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="admin-bar">
        <div className="wrap header-inner" style={{ flexWrap: "wrap" }}>
          <strong style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: "1.15rem" }}>Panel · Tostaduría Brava</strong>
          <AdminNav />
          <div className="header-actions">
            <Link href="/" className="icon-btn" style={{ color: "#c9bdb1" }}>Ver tienda</Link>
            <AdminLogout />
          </div>
        </div>
      </header>
      <main className="wrap" style={{ padding: "28px 0 72px" }}>{children}</main>
    </>
  );
}
