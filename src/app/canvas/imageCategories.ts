// Galería de imágenes por categoría (sección «Immagini»): cada una son unas búsquedas fijas en Pixabay, en el idioma de la
// interfaz, que la ruta /api/images?cat= junta y guarda en caché 24 h. Las comparten el panel y la ruta (que solo acepta
// estas: no se puede usar para buscar cualquier cosa sin pasar por el límite normal).
export type ImageCategory = { id: string; it: string; es: string; q: { it: string[]; es: string[] } };

export const IMAGE_CATEGORIES: ImageCategory[] = [
  { id: "pizza", it: "Pizza", es: "Pizza", q: { it: ["pizza", "pizza margherita"], es: ["pizza", "pizza margarita"] } },
  { id: "pasta", it: "Pasta", es: "Pasta", q: { it: ["pasta", "spaghetti"], es: ["pasta", "espaguetis"] } },
  { id: "meat", it: "Carne", es: "Carne", q: { it: ["bistecca", "carne alla griglia"], es: ["filete", "carne a la parrilla"] } },
  { id: "fish", it: "Pesce", es: "Pescado", q: { it: ["pesce", "gamberi"], es: ["pescado", "gambas"] } },
  { id: "veg", it: "Verdure", es: "Verduras", q: { it: ["verdure", "pomodoro", "insalata"], es: ["verduras", "tomate", "ensalada"] } },
  { id: "fruit", it: "Frutta", es: "Fruta", q: { it: ["frutta", "limone"], es: ["fruta", "limón"] } },
  { id: "dessert", it: "Dolci", es: "Postres", q: { it: ["torta", "gelato", "dolci"], es: ["pastel", "helado", "postres"] } },
  { id: "coffee", it: "Caffè", es: "Café", q: { it: ["caffè", "tazza di caffè"], es: ["café", "taza de café"] } },
  { id: "drinks", it: "Bevande", es: "Bebidas", q: { it: ["vino", "cocktail", "birra"], es: ["vino", "cóctel", "cerveza"] } },
  { id: "herbs", it: "Erbe e spezie", es: "Hierbas y especias", q: { it: ["basilico", "erbe aromatiche", "spezie"], es: ["albahaca", "hierbas aromáticas", "especias"] } },
  { id: "deco", it: "Decorazioni", es: "Decoraciones", q: { it: ["cornice", "ornamento", "fiori"], es: ["marco", "ornamento", "flores"] } },
  { id: "icons", it: "Icone", es: "Iconos", q: { it: ["icona cibo", "chef"], es: ["icono comida", "chef"] } },
];

export const imageCategory = (id: string) => IMAGE_CATEGORIES.find((c) => c.id === id);
