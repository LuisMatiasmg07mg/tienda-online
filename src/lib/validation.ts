import { z } from "zod";
import { DELIVERY, type DeliveryId } from "./store";
import { ORDER_STATUSES } from "./types";

const deliveryIds = DELIVERY.map((d) => d.id) as [DeliveryId, ...DeliveryId[]];

export const checkoutInput = z
  .object({
    items: z.array(z.object({ slug: z.string().min(1).max(60), quantity: z.number().int().min(1).max(20) })).min(1, "El carrito está vacío").max(30),
    name: z.string().trim().min(3, "Escribe tu nombre y apellido").max(80),
    email: z.string().trim().toLowerCase().email("Revisa tu email").max(120),
    phone: z.string().trim().regex(/^\+?(56)?\s?9[\s\d]{8,10}$/, "Escribe un celular chileno, por ejemplo +56 9 1234 5678"),
    delivery: z.enum(deliveryIds, { error: "Elige cómo recibir tu pedido" }),
    address: z.string().trim().max(160).default(""),
    notes: z.string().trim().max(300).default(""),
  })
  .refine((v) => v.delivery === "retiro" || v.address.length >= 6, { path: ["address"], message: "Escribe la dirección de despacho y la comuna" });

export const registerInput = z.object({
  name: z.string().trim().min(3, "Escribe tu nombre").max(80),
  email: z.string().trim().toLowerCase().email("Revisa tu email").max(120),
  password: z.string().min(8, "Usa al menos 8 caracteres").max(200),
});

export const loginInput = z.object({
  email: z.string().trim().toLowerCase().email("Revisa tu email"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export const statusInput = z.object({ status: z.enum(ORDER_STATUSES) });

export const productAdminInput = z.object({
  price: z.number().int().min(1, "El precio debe ser mayor que 0").max(10_000_000),
  stock: z.number().int().min(0, "El stock no puede ser negativo").max(100_000),
  active: z.boolean(),
});

export const fieldErrors = (e: z.ZodError) => z.flattenError(e).fieldErrors as Record<string, string[] | undefined>;
