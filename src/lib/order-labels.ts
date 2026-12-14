import { DELIVERY } from "./store";
import type { Order, OrderStatus } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pendiente: "Pendiente de pago", pagado: "Pagado", preparando: "En preparación", enviado: "Enviado",
  entregado: "Entregado", expirado: "Expirado", cancelado: "Cancelado",
};

export const deliveryLabel = (order: Pick<Order, "delivery">) => DELIVERY.find((d) => d.id === order.delivery)?.label ?? order.delivery;

export function timeline(order: Pick<Order, "status" | "delivery">) {
  const order_ = ["pagado", "preparando", "enviado", "entregado"] as const;
  const reached = order_.indexOf(order.status as (typeof order_)[number]);
  const pickup = order.delivery === "retiro";
  return [
    { label: "Pagado", done: reached >= 0 },
    { label: "En preparación", done: reached >= 1 },
    { label: pickup ? "Listo para retiro" : "En camino", done: reached >= 2 },
    { label: pickup ? "Retirado" : "Entregado", done: reached >= 3 },
  ];
}
