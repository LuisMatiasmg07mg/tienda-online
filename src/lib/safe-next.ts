/** Solo rutas internas: evita que ?next= mande al usuario a otro sitio después de ingresar. */
export const safeNext = (next: string | undefined, fallback: string) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
