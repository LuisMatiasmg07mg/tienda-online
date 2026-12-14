import type { Order, PaymentInfo } from "../types";

export interface PaymentProvider {
  readonly name: "mercadopago" | "simulado";
  /** Prepara el cobro y devuelve la URL a la que se envía al cliente para pagar. */
  createCheckout(order: Order, baseUrl: string): Promise<{ url: string }>;
  /**
   * Comprueba que una notificación viene de verdad del medio de pago y devuelve el id del pago.
   * null: la notificación es válida pero no es de un pago (se responde 200 y se ignora).
   * Lanza InvalidSignatureError si la firma no cuadra.
   */
  parseWebhook(req: Request, rawBody: string): Promise<{ paymentId: string } | null>;
  /** Consulta el pago directamente al medio de pago. Es la única fuente de verdad sobre su estado y monto. */
  getPayment(paymentId: string): Promise<PaymentInfo>;
}

export class InvalidSignatureError extends Error {
  constructor() { super("Firma de la notificación no válida"); }
}

export class PaymentProviderError extends Error {}
