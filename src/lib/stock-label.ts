/** Aviso de stock que ve el cliente; sin texto cuando hay de sobra. */
export function stockLabel(stock: number) {
  if (stock === 0) return { text: "Agotado", tone: "out" as const };
  if (stock <= 6) return { text: stock === 1 ? "Última unidad" : `Últimas ${stock} unidades`, tone: "warn" as const };
  return null;
}
