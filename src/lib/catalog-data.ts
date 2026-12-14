export type Category = "cafe" | "accesorios";

export type ProductSeed = {
  slug: string;
  name: string;
  category: Category;
  summary: string;
  description: string;
  details: [string, string][];
  price: number;
  stock: number;
  image: string;
  position: number;
};

/** Catálogo inicial de la tostaduría ficticia de la demo. */
export const PRODUCTS: ProductSeed[] = [
  {
    slug: "colombia-huila", name: "Colombia Huila", category: "cafe", price: 11990, stock: 40, image: "/productos/colombia-huila.webp", position: 1,
    summary: "Caramelo, manzana roja y chocolate con leche.",
    description: "Un café dulce y redondo de pequeños productores de Pitalito, Huila. Va bien en cualquier método: filtrado, prensa francesa o espresso.",
    details: [["Origen", "Pitalito, Huila"], ["Proceso", "Lavado"], ["Variedad", "Caturra y Castillo"], ["Tueste", "Medio"], ["Formato", "250 g en grano"]],
  },
  {
    slug: "etiopia-yirgacheffe", name: "Etiopía Yirgacheffe", category: "cafe", price: 13990, stock: 24, image: "/productos/etiopia-yirgacheffe.webp", position: 2,
    summary: "Floral, bergamota y durazno. Ligero y brillante.",
    description: "Cosechado en la región de Gedeo y secado en camas africanas. Es el café para probar en V60 o Chemex: aparecen las notas florales y una acidez limpia.",
    details: [["Origen", "Gedeo, Yirgacheffe"], ["Proceso", "Lavado"], ["Variedad", "Heirloom"], ["Tueste", "Claro"], ["Formato", "250 g en grano"]],
  },
  {
    slug: "brasil-cerrado", name: "Brasil Cerrado", category: "cafe", price: 10490, stock: 55, image: "/productos/brasil-cerrado.webp", position: 3,
    summary: "Maní tostado, cacao y poca acidez.",
    description: "Cuerpo alto y dulzor de frutos secos. Es la base de nuestro blend y funciona muy bien con leche.",
    details: [["Origen", "Cerrado Mineiro"], ["Proceso", "Natural"], ["Variedad", "Mundo Novo"], ["Tueste", "Medio oscuro"], ["Formato", "250 g en grano"]],
  },
  {
    slug: "peru-cajamarca", name: "Perú Cajamarca", category: "cafe", price: 11490, stock: 6, image: "/productos/peru-cajamarca.webp", position: 4,
    summary: "Panela, naranja y nuez. Certificado orgánico.",
    description: "De una cooperativa de San Ignacio, Cajamarca. Equilibrado y fácil de tomar todos los días.",
    details: [["Origen", "San Ignacio, Cajamarca"], ["Proceso", "Lavado"], ["Variedad", "Typica y Bourbon"], ["Tueste", "Medio"], ["Formato", "250 g en grano"]],
  },
  {
    slug: "blend-espresso", name: "Blend Espresso Brava", category: "cafe", price: 10990, stock: 70, image: "/productos/blend-espresso.webp", position: 5,
    summary: "Chocolate amargo y crema espesa. Pensado para máquina.",
    description: "Brasil Cerrado con un toque de Colombia Huila. Da un espresso con cuerpo y crema, y no se pierde en un capuchino.",
    details: [["Composición", "70 % Brasil, 30 % Colombia"], ["Tueste", "Medio oscuro"], ["Ideal para", "Espresso y leche"], ["Formato", "500 g en grano"]],
  },
  {
    slug: "descafeinado", name: "Descafeinado Colombia", category: "cafe", price: 12490, stock: 0, image: "/productos/descafeinado.webp", position: 6,
    summary: "Descafeinado con agua de montaña. Cacao y caña de azúcar.",
    description: "Descafeinado sin químicos, mediante el proceso de agua de montaña. Todo el sabor para la tarde.",
    details: [["Origen", "Tolima"], ["Proceso", "Mountain Water"], ["Tueste", "Medio"], ["Formato", "250 g en grano"]],
  },
  {
    slug: "kit-v60", name: "Kit de filtrado V60", category: "accesorios", price: 24990, stock: 12, image: "/productos/kit-v60.webp", position: 7,
    summary: "Gotero, jarro de vidrio y 40 filtros.",
    description: "Todo lo necesario para empezar con café filtrado. Incluye una guía impresa con nuestras recetas.",
    details: [["Incluye", "Gotero 02, jarro 600 ml, 40 filtros"], ["Material", "Cerámica y vidrio"], ["Rinde", "1 a 4 tazas"]],
  },
  {
    slug: "chemex", name: "Cafetera Chemex 6 tazas", category: "accesorios", price: 54990, stock: 4, image: "/productos/chemex.webp", position: 8,
    summary: "Vidrio de borosilicato y collar de madera.",
    description: "Un clásico del filtrado: taza limpia y sin sedimentos. Usa filtros de papel gruesos (no incluidos).",
    details: [["Capacidad", "900 ml (6 tazas)"], ["Material", "Vidrio y madera"], ["Filtros", "Se venden por separado"]],
  },
  {
    slug: "taza-ceramica", name: "Taza de cerámica 250 ml", category: "accesorios", price: 8990, stock: 30, image: "/productos/taza-ceramica.webp", position: 9,
    summary: "Gres esmaltado a mano por un taller de Pirque.",
    description: "Cada taza es un poco distinta. Apta para lavavajillas y microondas.",
    details: [["Capacidad", "250 ml"], ["Material", "Gres esmaltado"], ["Hecha en", "Pirque, Chile"]],
  },
  {
    slug: "maquina-espresso", name: "Máquina espresso semiprofesional", category: "accesorios", price: 389990, stock: 2, image: "/productos/maquina-espresso.webp", position: 10,
    summary: "Molino integrado, vaporizador y control de temperatura.",
    description: "Para preparar espresso de cafetería en casa. Incluye calibración y una clase de 30 minutos en la tostaduría.",
    details: [["Presión", "15 bar"], ["Molino", "Cónico integrado"], ["Garantía", "1 año"]],
  },
];
