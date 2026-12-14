import type { Category } from "./catalog-data";

export type Product = {
  slug: string; name: string; category: Category; summary: string; description: string;
  details: [string, string][]; price: number; stock: number; image: string; position: number; active: boolean;
};

export const ORDER_STATUSES = ["pendiente", "pagado", "preparando", "enviado", "entregado", "expirado", "cancelado"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderItem = { productSlug: string; name: string; unitPrice: number; quantity: number };

export type Order = {
  id: string; number: number; userId: string | null; email: string; name: string; phone: string;
  delivery: string; address: string; notes: string; subtotal: number; shipping: number; total: number;
  status: OrderStatus; provider: string; checkoutUrl: string | null; paymentId: string | null; paymentStatus: string | null;
  adminNote: string; createdAt: Date; paidAt: Date | null; items: OrderItem[];
};

export type PaymentStatus = "approved" | "rejected" | "pending" | "in_process" | "cancelled" | "refunded" | "charged_back";

/** Pago tal como lo informa el medio de pago, consultado por el servidor (nunca lo que manda el navegador). */
export type PaymentInfo = { id: string; orderId: string; status: PaymentStatus; amount: number };
