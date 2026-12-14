import { Coffee, Flame, Truck } from "lucide-react";
import Image from "next/image";
import { Catalog } from "@/components/Catalog";
import { listProducts } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { clp } from "@/lib/format";
import { STORE } from "@/lib/store";

export default async function Home() {
  const products = await listProducts(await getDb());
  return (
    <>
      <section className="wrap hero">
        <div>
          <span className="eyebrow">{STORE.tagline}</span>
          <h1>Café recién tostado, <em>directo a tu casa</em></h1>
          <p>Granos de origen tostados cada lunes en Ñuñoa. Elige, paga en línea y te llega en 24 a 48 horas.</p>
          <div className="hero-actions">
            <a href="#tienda" className="btn btn-primary">Ver el café</a>
            <a href="#como-comprar" className="btn btn-secondary">Cómo comprar</a>
          </div>
          <ul className="hero-facts">
            <li><Flame size={18} aria-hidden /> Tostado esta semana</li>
            <li><Truck size={18} aria-hidden /> Despacho gratis desde {clp(STORE.freeShippingFrom)}</li>
            <li><Coffee size={18} aria-hidden /> Retiro en tienda sin costo</li>
          </ul>
        </div>
        <div className="hero-img">
          <Image src="/productos/hero.webp" alt="Granos de café, café molido y un capuchino sobre una tabla de madera" fill priority sizes="(max-width: 860px) 100vw, 55vw" />
        </div>
      </section>

      <section className="section" id="tienda" style={{ paddingTop: 0 }}>
        <div className="wrap"><Catalog products={products} /></div>
      </section>

      <section className="section" id="como-comprar">
        <div className="wrap">
          <div className="section-head"><div><span className="eyebrow">Cómo comprar</span><h2>Tres pasos y listo</h2></div></div>
          <ol className="steps">
            <li><h3>Arma tu pedido</h3><p className="muted">Agrega café y accesorios al carrito. Te avisamos si queda poco stock.</p></li>
            <li><h3>Paga en línea</h3><p className="muted">Con tarjeta de crédito o débito a través de Mercado Pago. Puedes comprar sin crear una cuenta.</p></li>
            <li><h3>Recíbelo o retíralo</h3><p className="muted">Despachamos en Santiago en 24 a 48 horas hábiles, o lo retiras en la tostaduría.</p></li>
          </ol>
        </div>
      </section>
    </>
  );
}
