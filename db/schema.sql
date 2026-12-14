-- Esquema de la tienda. Es idempotente: se aplica en cada build (scripts/migrate.mjs) y al iniciar la demo.

create table if not exists products (
  slug text primary key,
  name text not null,
  category text not null check (category in ('cafe', 'accesorios')),
  summary text not null,
  description text not null,
  details jsonb not null default '[]',
  price integer not null check (price > 0),
  -- Unidades disponibles. Se descuentan al crear el pedido (reserva) y vuelven si el pedido expira o se cancela.
  stock integer not null check (stock >= 0),
  image text not null,
  position integer not null default 0,
  active boolean not null default true
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users (id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity (start with 1001) unique,
  user_id uuid references users (id) on delete set null,
  email text not null,
  name text not null,
  phone text not null,
  delivery text not null,
  address text not null default '',
  notes text not null default '',
  subtotal integer not null check (subtotal >= 0),
  shipping integer not null check (shipping >= 0),
  total integer not null check (total = subtotal + shipping),
  status text not null default 'pendiente'
    check (status in ('pendiente', 'pagado', 'preparando', 'enviado', 'entregado', 'expirado', 'cancelado')),
  provider text not null,
  checkout_url text,
  payment_id text,
  -- Último estado informado por el medio de pago (aprobado, rechazado, en proceso…).
  payment_status text,
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_idx on orders (user_id, created_at desc);
create index if not exists orders_status_idx on orders (status, created_at);

create table if not exists order_items (
  order_id uuid not null references orders (id) on delete cascade,
  product_slug text not null references products (slug),
  name text not null,
  unit_price integer not null check (unit_price > 0),
  quantity integer not null check (quantity > 0),
  primary key (order_id, product_slug)
);

-- Cada notificación de pago procesada. La clave primaria hace que una notificación repetida no se aplique dos veces.
create table if not exists payment_events (
  id text primary key,
  order_id uuid not null references orders (id) on delete cascade,
  payment_id text not null,
  status text not null,
  amount integer not null,
  received_at timestamptz not null default now()
);
