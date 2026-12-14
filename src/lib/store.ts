export const STORE = {
  name: "Tostaduría Brava",
  tagline: "Café de especialidad tostado en Santiago",
  address: "Av. José Pedro Alessandri 1250, Ñuñoa",
  timeZone: "America/Santiago",
  /** Envío gratis desde este subtotal. */
  freeShippingFrom: 40000,
  /** Minutos que un pedido sin pagar mantiene reservado el stock. */
  reservationMinutes: 30,
  maxPerProduct: 20,
};

/** Zonas de despacho en la Región Metropolitana. */
export const DELIVERY = [
  { id: "retiro", label: "Retiro en la tostaduría (Ñuñoa)", price: 0 },
  { id: "zona-1", label: "Despacho zona centro-oriente", price: 2990, comunas: "Santiago, Providencia, Ñuñoa, Las Condes, Vitacura, La Reina, Macul, San Miguel" },
  { id: "zona-2", label: "Despacho resto de Santiago", price: 3990, comunas: "Otras comunas del Gran Santiago" },
] as const;

export type DeliveryId = (typeof DELIVERY)[number]["id"];

export function shippingCost(delivery: DeliveryId, subtotal: number) {
  const option = DELIVERY.find((d) => d.id === delivery)!;
  if (option.price === 0) return 0;
  return subtotal >= STORE.freeShippingFrom ? 0 : option.price;
}
