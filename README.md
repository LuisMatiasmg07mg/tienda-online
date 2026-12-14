# Tostaduría Brava · tienda online con pagos

Tienda online completa para una tostaduría de café de especialidad (negocio ficticio): catálogo, carrito, checkout con despacho por zona, pago con **Mercado Pago Checkout Pro**, cuentas de clientes y un panel para el negocio con pedidos, estados de despacho y stock.

Sin configurar nada corre en **modo demo**: base Postgres en memoria (PGlite) y una pasarela simulada donde eliges si el pago se aprueba o se rechaza. Con variables de entorno pasa a Postgres real y a cobros reales con Mercado Pago.

## Qué resuelve

**Para el cliente**
- Catálogo con filtros, ficha de producto y avisos de stock ("Últimas 4 unidades", "Agotado").
- Carrito persistente que nunca deja pedir más de lo que hay.
- Checkout con validación por campo, celular chileno y despacho por zona: retiro gratis, despacho gratis desde $40.000.
- Página de seguimiento del pedido con línea de tiempo y reintento de pago si fue rechazado.
- Cuenta opcional para ver el historial de pedidos.

**Para el negocio** (`/admin`)
- Ventas cobradas de los últimos 30 días, pedidos por preparar y pedidos esperando pago.
- Lista de pedidos filtrable por estado y ficha con datos de contacto y del pago.
- Cambio de estado en orden: pagado → en preparación → enviado → entregado. Cancelar devuelve el stock.
- Edición rápida de precio, stock y visibilidad de cada producto.

## Cómo funciona el pago (lo importante)

1. **El precio lo pone el servidor.** El carrito solo envía productos y cantidades; precios, despacho y total salen de la base de datos. La base además exige `total = subtotal + despacho`.
2. **El stock se reserva al crear el pedido**, dentro de una transacción con `select … for update`, así dos personas no pueden comprar la última unidad. Si el pago no llega en 30 minutos el pedido expira y el stock vuelve.
3. **El webhook no se cree a ciegas.** Se valida la firma `x-signature` de Mercado Pago (HMAC-SHA256) y luego se consulta el pago a la API. Lo que manda es la respuesta de la API, no el aviso.
4. **Cada aviso se aplica una sola vez.** Mercado Pago reintenta avisos; cada evento queda registrado (`payment_events`) y los repetidos no hacen nada.
5. **Los casos raros quedan cubiertos:**
   - Un pago rechazado deja el pedido pendiente para reintentar.
   - Si el monto pagado no coincide, el pedido queda con una nota para el negocio.
   - Si el pago llega después de expirar, se vuelve a reservar el stock o se avisa que ya no hay.

La pasarela simulada de la demo emite pagos firmados y pasa por el mismo camino que un pago real.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Postgres (`postgres`) / PGlite · Zod · Vitest · GitHub Actions.

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000. El panel está en `/admin` con la contraseña `demo1234`. Los datos de la demo se reinician al reiniciar el servidor.

La tienda parte con 15 pedidos de ejemplo en todos los estados, para que el panel muestre ventas desde el primer momento. Se cargan una sola vez, cuando no hay ningún pedido; con `DEMO_ORDERS=off` no se cargan.

## Pruebas

```bash
npm test
```

42 pruebas: reserva y liberación de stock, compras simultáneas de la última unidad, transiciones de estado, firma e idempotencia del webhook, montos que no cuadran, cuentas y sesiones, rutas de la API y protección del panel. Sin `DATABASE_URL` corren contra PGlite; con `DATABASE_URL` corren contra Postgres real, como en CI.

## Publicar en Vercel con Postgres y Mercado Pago

1. Importa el repositorio en Vercel y conecta una base Postgres (por ejemplo Neon) para tener `DATABASE_URL`. El build aplica `db/schema.sql` solo y el catálogo se carga la primera vez.
2. Define `ADMIN_PASSWORD` para el panel. Sin ella se usa la contraseña de la demo y se muestra en pantalla.
3. Define `SESSION_SECRET` con un texto largo y aleatorio.
4. Para cobrar con Mercado Pago, en [mercadopago.cl/developers](https://www.mercadopago.cl/developers) crea una aplicación de Checkout Pro y:
   - copia el **Access Token** (el de prueba mientras pruebas) en `MP_ACCESS_TOKEN`;
   - en **Webhooks**, configura la URL `https://TU-DOMINIO/api/webhooks/mercadopago` con el evento *Pagos* y copia la **clave secreta** en `MP_WEBHOOK_SECRET`;
   - define `SITE_URL` con tu dominio.
5. Haz un pedido y paga con las tarjetas de prueba de Mercado Pago.

Ver `.env.example` para la lista completa.

## Estructura

```
db/schema.sql            tablas, restricciones y numeración de pedidos
src/lib/orders.ts        crear pedido, reservar stock, aplicar pagos, estados
src/lib/payments/        Mercado Pago, pasarela simulada y verificación de firmas
src/lib/users.ts         cuentas (scrypt) y sesiones (token guardado como hash)
src/app/(tienda)/        tienda, checkout, seguimiento y cuenta
src/app/admin/           panel del negocio
src/app/api/             pedidos, webhook, pago simulado, cuentas y panel
tests/                   pruebas de dominio, pagos y API
```

Las fotos son de Unsplash. La tienda, sus productos y su dirección son ficticios.
