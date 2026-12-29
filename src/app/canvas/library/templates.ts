import type { El, Paper } from "../model";
import { type Block, buildLibrary, type Look, type Measure } from "./build";
import { searchLibrary } from "./search";

/* Biblioteca de plantillas (sección «Modelli»). Para añadir una: un estilo de LOOKS (o una variante), sus bloques y las palabras por
   las que se debe encontrar. Los textos son de ejemplo y se cambian en la hoja. */

type L = "it" | "es";
type T = (it: string, es: string) => string;
export type Template = { id: string; cat: CatId; it: string; es: string; tags: string; look: Look; blocks: (t: T, lang: L) => Block[] };

export const LIBRARY_CATS = [
  { id: "menu", it: "Menù e carte", es: "Menús y cartas" },
  { id: "signs", it: "Hotel e avvisi", es: "Hotel y avisos" },
  { id: "events", it: "Eventi e feste", es: "Eventos y fiestas" },
  { id: "promo", it: "Offerte e locale", es: "Ofertas y local" },
] as const;
type CatId = (typeof LIBRARY_CATS)[number]["id"];

const mono: Look = { bg: "#ffffff", ink: "#151515", accent: "#151515", soft: "#9a9a9a", on: "#ffffff", title: "jost", body: "jost" };
const gold: Look = { bg: "#14181c", ink: "#f4ecd8", accent: "#c9a24a", soft: "#8d7a4c", on: "#14181c", title: "cinzel", body: "cormorant" };
const trattoria: Look = { bg: "#fbf3e4", ink: "#3a2418", accent: "#b03a2e", soft: "#e5a77a", on: "#fff8ec", title: "playfair", body: "lora" };
const sea: Look = { bg: "#f2f9fa", ink: "#173033", accent: "#2a7680", soft: "#99c4c8", on: "#ffffff", title: "josefin", body: "quicksand" };
const green: Look = { bg: "#f5f7ee", ink: "#24331f", accent: "#4a7338", soft: "#b5cf9f", on: "#ffffff", title: "dmserif", body: "quicksand" };
const rose: Look = { bg: "#fdf1f2", ink: "#4a1f2b", accent: "#b9355a", soft: "#f0b3c0", on: "#ffffff", title: "greatvibes", body: "cormorant" };
const sunny: Look = { bg: "#fff4da", ink: "#3b2a12", accent: "#d3602a", soft: "#ffc75a", on: "#ffffff", title: "pacifico", body: "poppins" };
const night: Look = { bg: "#161033", bgTo: "#4a1f66", ink: "#ffffff", accent: "#ff6fae", soft: "#7ad7ff", on: "#1a1035", title: "bebas", body: "montserrat" };
const xmas: Look = { bg: "#123a2c", ink: "#fbf4e2", accent: "#dcb865", soft: "#d4574a", on: "#123a2c", title: "playfair", body: "lora" };
const chalk: Look = { bg: "#23282b", ink: "#f5f2ea", accent: "#f0c15a", soft: "#9fb3b8", on: "#23282b", title: "amatic", body: "caveat" };
const wine: Look = { bg: "#faf5f0", ink: "#2d1519", accent: "#7a1f33", soft: "#c9a0a4", on: "#fff6f0", title: "cormorant", body: "garamond" };

const olive: Look = { bg: "#5f6b3a", card: "#fbf8ec", ink: "#2f331f", accent: "#66722f", soft: "#c3b86a", on: "#fbf8ec", title: "baskerville", body: "garamond" };
const terra: Look = { bg: "#c8694a", card: "#fff7ef", ink: "#4a2418", accent: "#b14f31", soft: "#f0b48e", on: "#ffffff", title: "abril", body: "raleway" };
const navy: Look = { bg: "#1d3461", card: "#ffffff", ink: "#16243f", accent: "#1d3461", soft: "#8fb1de", on: "#ffffff", title: "oswald", body: "montserrat" };
const coffee: Look = { bg: "#efe3d3", ink: "#3b2417", accent: "#7b4a2b", soft: "#c79f78", on: "#fff8f0", title: "satisfy", body: "josefin" };
const pop: Look = { bg: "#ffe45c", ink: "#1c1c3a", accent: "#e0286f", soft: "#2fa8c9", on: "#ffffff", title: "bebas", body: "poppins" };
const lilac: Look = { bg: "#f4effa", ink: "#352350", accent: "#7a4fb0", soft: "#cdb5ea", on: "#ffffff", title: "dancing", body: "quicksand" };
const sky: Look = { bg: "#dff2fb", ink: "#12384c", accent: "#0f6f95", soft: "#ffc75a", on: "#ffffff", title: "pacifico", body: "quicksand" };

const title = (s: string, size = 22, o: Partial<Extract<Block, { t: "text" }>> = {}): Block => ({ t: "text", s, size, title: true, bold: true, fill: "accent", ...o });
const text = (s: string, size = 6, o: Partial<Extract<Block, { t: "text" }>> = {}): Block => ({ t: "text", s, size, ...o });
const head = (s: string): Block => title(s, 9.5, { gap: 8 });
const art = (id: string, h: number, gap?: number): Block => ({ t: "art", id, h, gap });
const rows = (...items: (readonly [string, string, string?])[]): Block => ({ t: "rows", items });
const list = (...items: (readonly [string, string?])[]): Block => ({ t: "list", items, gap: 9 });
const steps = (...items: (readonly [string, string?])[]): Block => ({ t: "list", items, numbers: true, gap: 9 });
const pill = (s: string, size = 6.5): Block => ({ t: "pill", s, size, gap: 7 });
// Avisos: el texto grande en el idioma de la app y debajo, más pequeño, los otros (con el español, catalán e inglés)
const others = (lang: L, ca: string, en: string, size = 7): Block[] => [...(lang === "es" ? [text(ca, size, { gap: 6 })] : []), text(en, size, { italic: true, gap: lang === "es" ? 2 : 6 })];
const also = (lang: L, ca: string, en: string) => (lang === "es" ? `${ca} · ${en}` : en);

export const LIBRARY: Template[] = [
  // ---------------------------------------------------------------- menús y cartas
  { id: "menu-day", cat: "menu", it: "Menù del giorno", es: "Menú del día", tags: "comida pranzo almuerzo primero segundo postre restaurante bar diario lunch daily", look: { ...trattoria, frame: "frame-double" }, blocks: (t) => [
    title(t("Menù del giorno", "Menú del día")), art("div-branch", 8),
    head(t("Primi", "Primeros")), text(t("Primo piatto uno\nPrimo piatto due\nPrimo piatto tre", "Primer plato uno\nPrimer plato dos\nPrimer plato tres"), 7),
    head(t("Secondi", "Segundos")), text(t("Secondo piatto uno\nSecondo piatto due\nSecondo piatto tre", "Segundo plato uno\nSegundo plato dos\nSegundo plato tres"), 7),
    text(t("Pane, bibita e dolce inclusi", "Pan, bebida y postre incluidos"), 5, { italic: true, gap: 9 }), pill("15,90 €", 10)] },
  { id: "menu-chalk", cat: "menu", it: "Lavagna del giorno", es: "Pizarra del día", tags: "menu tiza negro bar tapas platos comida rustico lavagna gesso chalkboard", look: { ...chalk, frame: "line" }, blocks: (t) => [
    title(t("Oggi consigliamo", "Hoy recomendamos"), 24), art("div-swash", 9),
    rows([t("Piatto di esempio uno", "Plato de ejemplo uno"), "9 €"], [t("Piatto di esempio due", "Plato de ejemplo dos"), "11 €"], [t("Piatto di esempio tre", "Plato de ejemplo tres"), "8,50 €"], [t("Piatto di esempio quattro", "Plato de ejemplo cuatro"), "14 €"], [t("Dolce della casa", "Postre de la casa"), "5 €"]),
    art("doodle-sun", 26, 9), text(t("Buon appetito!", "¡Buen provecho!"), 9)] },
  { id: "menu-gold", cat: "menu", it: "Menù degustazione", es: "Menú degustación", tags: "elegante lujo gourmet negro dorado oro cena chef noche tasting restaurante", look: { ...gold, frame: "frame-deco" }, blocks: (t) => [
    title(t("Menù degustazione", "Menú degustación"), 17), art("div-deco", 8),
    ...[t("Benvenuto dello chef", "Bienvenida del chef"), t("Antipasto di stagione", "Entrante de temporada"), t("Piatto di pesce", "Plato de pescado"), t("Piatto di carne", "Plato de carne"), t("Dolce", "Postre")].map((s) => text(s, 8.5, { gap: 6 })),
    art("div-diamond", 7, 9), text(t("65 € a persona · Vini esclusi", "65 € por persona · Vinos no incluidos"), 6, { italic: true })] },
  { id: "menu-wine", cat: "menu", it: "Carta dei vini", es: "Carta de vinos", tags: "vino vi bodega tinto blanco cava copa rosso bianco cantina enoteca wine list", look: { ...wine, corners: "corner-bracket", cornerSize: 0.15 }, blocks: (t) => [
    { t: "icon", kind: "wine", h: 13 }, title(t("Carta dei vini", "Carta de vinos"), 18), art("div-flourish", 9),
    head(t("Rossi", "Tintos")), rows([t("Vino rosso uno", "Vino tinto uno"), "18 €", t("Denominazione · Uva", "Denominación · Uva")], [t("Vino rosso due", "Vino tinto dos"), "24 €", t("Denominazione · Uva", "Denominación · Uva")]),
    head(t("Bianchi", "Blancos")), rows([t("Vino bianco uno", "Vino blanco uno"), "16 €", t("Denominazione · Uva", "Denominación · Uva")], [t("Vino bianco due", "Vino blanco dos"), "21 €", t("Denominazione · Uva", "Denominación · Uva")]),
    head(t("Bollicine", "Espumosos")), rows([t("Spumante brut", "Cava brut"), "20 €"])] },
  { id: "menu-cocktail", cat: "menu", it: "Carta dei cocktail", es: "Carta de cócteles", tags: "coctel copas bar bebidas gin mojito noche drinks bevande", look: { ...night, corners: "corner-deco", two: true, cornerSize: 0.34 }, blocks: (t) => [
    title("Cocktails", 34), art("div-stars", 8),
    rows(["Mojito", "9 €", t("Rum, lime, menta, soda", "Ron, lima, menta, soda")], ["Negroni", "9 €", t("Gin, vermut rosso, bitter", "Ginebra, vermut rojo, bíter")], ["Spritz", "8 €", t("Prosecco, bitter, soda", "Prosecco, bíter, soda")], ["Margarita", "9,50 €", t("Tequila, triple sec, lime", "Tequila, triple seco, lima")], ["Gin tonic", "9 €", t("Gin, tonica, agrumi", "Ginebra, tónica, cítricos")]),
    text(t("Chiedi le versioni senza alcol", "Pregunta por las versiones sin alcohol"), 5, { italic: true, gap: 10 })] },
  { id: "menu-breakfast", cat: "menu", it: "Carta della colazione", es: "Carta de desayunos", tags: "cafe brunch cafeteria tostadas bolleria merienda manana breakfast bar", look: { ...sunny, band: 2 }, blocks: (t) => [
    art("doodle-sun", 28), title(t("Colazioni", "Desayunos"), 24),
    rows([t("Caffè", "Café solo"), "1,50 €"], [t("Cappuccino", "Café con leche"), "1,90 €"], [t("Succo d'arancia", "Zumo de naranja"), "3,50 €"], [t("Cornetto", "Cruasán"), "2,20 €"], [t("Toast prosciutto e formaggio", "Tostada con tomate y jamón"), "4,50 €"], [t("Yogurt con frutta", "Yogur con fruta"), "4 €"]),
    pill(t("Caffè + cornetto 3,20 €", "Café + cruasán 3,20 €"))] },
  { id: "menu-pizza", cat: "menu", it: "Pizzeria", es: "Pizzería", tags: "pizza italiano italia horno carta forno trattoria", look: { ...trattoria, accent: "#a8321f", soft: "#6f9a4a", band: 2, title: "abril" }, blocks: (t) => [
    text(t("Forno a legna", "Horno de leña"), 6, { italic: true }), title("Pizzeria", 27, { gap: 2 }),
    rows(["Margherita", "9 €", t("Pomodoro, mozzarella, basilico", "Tomate, mozzarella, albahaca")], ["Marinara", "8 €", t("Pomodoro, aglio, origano", "Tomate, ajo, orégano")], ["Diavola", "11 €", t("Pomodoro, mozzarella, salame piccante", "Tomate, mozzarella, salami picante")], ["Quattro formaggi", "12 €", t("Mozzarella e tre formaggi", "Mozzarella y tres quesos")], ["Vegetariana", "11 €", t("Mozzarella e verdure di stagione", "Mozzarella y verduras de temporada")]),
    art("olive", 18, 8)] },
  { id: "menu-minimal", cat: "menu", it: "Menù minimalista", es: "Carta minimalista", tags: "blanco negro byn sencillo moderno simple restaurante bianco nero menu", look: { ...mono, title: "raleway", body: "raleway" }, blocks: (t) => [
    title(t("MENÙ", "MENÚ"), 21), art("div-double", 5),
    head(t("Per iniziare", "Para empezar")), rows([t("Piatto di esempio uno", "Plato de ejemplo uno"), "8 €"], [t("Piatto di esempio due", "Plato de ejemplo dos"), "9,50 €"]),
    head(t("Principali", "Principales")), rows([t("Piatto di esempio tre", "Plato de ejemplo tres"), "14 €"], [t("Piatto di esempio quattro", "Plato de ejemplo cuatro"), "16 €"]),
    head(t("Dolci", "Postres")), rows([t("Dolce di esempio", "Postre de ejemplo"), "6 €"])] },
  { id: "menu-veg", cat: "menu", it: "Menù vegetariano", es: "Menú vegetariano", tags: "vegano ensalada sano verde healthy saludable verdura bio ecologico insalate vegan", look: { ...green, corners: "corner-leaves" }, blocks: (t) => [
    { t: "icon", kind: "leaf", h: 15 }, title(t("Cucina verde", "Cocina verde"), 20), art("div-leaves", 9),
    rows([t("Crema di verdure", "Crema de verduras"), "7 €", t("Con semi tostati", "Con semillas tostadas")], [t("Insalata di stagione", "Ensalada de temporada"), "9 €", t("Verdure dell'orto e agrumi", "Verduras de la huerta y cítricos")], [t("Risotto ai funghi", "Arroz con setas"), "13 €", t("Con erbe fresche", "Con hierbas frescas")], [t("Frutta fresca", "Fruta fresca"), "5 €", t("Tagliata al momento", "Cortada al momento")])] },
  { id: "menu-kids", cat: "menu", it: "Menù bambini", es: "Menú infantil", tags: "ninos nino kids familia colores divertido bimbi", look: { ...sunny, bg: "#eaf7ff", ink: "#1f3350", accent: "#d9502e", soft: "#ffc75a", top: "bunting" }, blocks: (t) => [
    title(t("Menù bimbi", "Menú infantil"), 23), art("smile", 32),
    steps([t("Pasta al pomodoro", "Pasta con tomate"), t("o crema di verdure", "o crema de verduras")], [t("Pollo con patatine", "Pollo con patatas"), t("o mini hamburger", "o mini hamburguesa")], [t("Gelato", "Helado"), t("o frutta", "o fruta")]),
    pill("9,90 €", 10)] },
  { id: "menu-tapas", cat: "menu", it: "Tapas", es: "Tapas y raciones", tags: "bar picar tapa racion pincho pintxos cana espanol terraza stuzzichini", look: terra, blocks: (t) => [
    title("Tapas", 30), art("div-wave", 7),
    rows([t("Patate piccanti", "Patatas bravas"), "5,50 €"], [t("Crocchette della casa", "Croquetas de la casa"), "7 €"], [t("Tortilla di patate", "Tortilla de patatas"), "4,50 €"], [t("Calamari fritti", "Calamares a la romana"), "9 €"], [t("Prosciutto iberico", "Jamón ibérico"), "14 €"], [t("Pane e pomodoro", "Pan con tomate"), "3 €"]),
    pill(t("Tapa + birra 4 €", "Tapa + caña 4 €"))] },
  { id: "menu-fish", cat: "menu", it: "Specialità di mare", es: "Pescados y mariscos", tags: "pescado marisco mar marisqueria peix pesce frutti di mare arroz gambas seafood fish playa", look: { ...navy, title: "playfair", body: "lora", card: undefined, bg: "#eef5fb", soft: "#7fb0d8", corners: "corner-waves" }, blocks: (t) => [
    title(t("Dal mare", "Del mar"), 25), art("div-wave", 8),
    rows([t("Gamberi alla griglia", "Gambas a la plancha"), "16 €", t("Con aglio e prezzemolo", "Con ajo y perejil")], [t("Cozze al vapore", "Mejillones al vapor"), "11 €", t("Con limone e alloro", "Con limón y laurel")], [t("Polpo alla griglia", "Pulpo a la brasa"), "19 €", t("Con purè di patate", "Con puré de patata")], [t("Pesce del giorno", "Pescado del día"), t("s.q.", "s/m"), t("Chiedi al personale", "Pregunte al personal")])] },
  { id: "menu-rice", cat: "menu", it: "Paella e risi", es: "Paellas y arroces", tags: "arroz paella fideua valenciana domingo arros riso marisco", look: { ...sunny, accent: "#b8481f", title: "abril", body: "lora", card: "#fffdf7", bg: "#f0b63f" }, blocks: (t) => [
    text(t("Minimo 2 persone", "Mínimo 2 personas"), 6, { italic: true }), title(t("Paella e risi", "Arroces"), 28, { gap: 2 }), art("div-flourish", 9),
    rows([t("Paella di mare", "Paella de marisco"), "18 €"], [t("Paella di carne", "Paella de carne"), "16 €"], [t("Paella di verdure", "Paella de verduras"), "15 €"], [t("Riso al nero di seppia", "Arroz negro"), "17 €"], [t("Fideuà", "Fideuá"), "16 €"]),
    text(t("Prezzo a persona · 25 minuti di attesa", "Precio por persona · 25 minutos de espera"), 5, { gap: 10 })] },
  { id: "menu-burger", cat: "menu", it: "Hamburgeria", es: "Hamburguesería", tags: "hamburguesa burger patatas fritas comida rapida fast food americano street food", look: { ...pop, bg: "#1f1b1a", ink: "#fff6e6", accent: "#ffb52e", soft: "#e2512f", on: "#1f1b1a", title: "bebas" }, blocks: (t) => [
    title("BURGERS", 44), art("div-zigzag", 9),
    rows([t("Classica", "Clásica"), "9 €", t("Manzo, lattuga, pomodoro, cipolla", "Ternera, lechuga, tomate, cebolla")], ["Cheese", "10 €", t("Manzo, doppio cheddar, cetriolini", "Ternera, doble cheddar, pepinillos")], ["Bacon", "11 €", t("Manzo, bacon croccante, salsa BBQ", "Ternera, beicon crujiente, salsa BBQ")], [t("Vegetale", "Vegetal"), "10 €", t("Burger di ceci e avocado", "Hamburguesa de garbanzos y aguacate")]),
    pill(t("Menù con patatine e bibita +3 €", "Menú con patatas y bebida +3 €"))] },
  { id: "menu-dessert", cat: "menu", it: "Carta dei dolci", es: "Carta de postres", tags: "postre dulce tarta helado pastel reposteria dolce torta gelato dessert pasteleria", look: { ...rose, title: "dancing", corners: "corner-lace", two: true, cornerSize: 0.3 }, blocks: (t) => [
    title(t("Dolci", "Postres"), 28), art("div-heart", 8),
    rows([t("Crema catalana", "Crema catalana"), "5,50 €"], [t("Torta al formaggio", "Tarta de queso"), "6 €"], [t("Tortino al cioccolato", "Coulant de chocolate"), "6,50 €"], [t("Frutta di stagione", "Fruta de temporada"), "4,50 €"], [t("Gelato (2 gusti)", "Helado (2 bolas)"), "5 €"])] },
  { id: "menu-coffee", cat: "menu", it: "Carta dei caffè", es: "Carta de cafés", tags: "cafe te infusion cafeteria capuchino barista tea caffetteria bebidas calientes", look: { ...coffee, frame: "line" }, blocks: (t) => [
    { t: "icon", kind: "coffee", h: 22 }, title(t("Caffè e tè", "Cafés y tés"), 23), art("div-scroll", 9),
    rows([t("Espresso", "Café solo"), "1,40 €"], [t("Macchiato", "Cortado"), "1,50 €"], [t("Caffellatte", "Café con leche"), "1,80 €"], ["Cappuccino", "2,20 €"], [t("Cioccolata calda", "Chocolate a la taza"), "3 €"], [t("Tè e tisane", "Tés e infusiones"), "1,80 €"])] },
  { id: "menu-beer", cat: "menu", it: "Carta delle birre", es: "Carta de cervezas", tags: "cerveza birra artesana cana pinta jarra pub ipa beer grifo cervesa", look: { ...chalk, title: "oswald", body: "josefin", accent: "#e9a93a", corners: "corner-lines" }, blocks: (t) => [
    title(t("Birre", "Cervezas"), 30), art("wheat", 34),
    rows([t("Bionda alla spina", "Rubia de barril"), "3 €", "4,8 %"], [t("Rossa artigianale", "Tostada artesana"), "4,50 €", "5,6 %"], ["IPA", "5 €", "6,2 %"], [t("Di frumento", "De trigo"), "4,50 €", "5,2 %"], [t("Analcolica", "Sin alcohol"), "2,80 €", "0,0 %"])] },
  { id: "menu-group", cat: "menu", it: "Menù per gruppi", es: "Menú de grupo", tags: "grupos empresa banquete cerrado reserva amigos compartir gruppo azienda evento", look: olive, blocks: (t) => [
    title(t("Menù per gruppi", "Menú de grupo"), 19), text(t("Minimo 10 persone", "Mínimo 10 personas"), 6, { italic: true, gap: 3 }), art("div-leaves", 9),
    head(t("Da condividere", "Para compartir")), text(t("Antipasto uno · Antipasto due · Antipasto tre", "Entrante uno · Entrante dos · Entrante tres"), 6.2),
    head(t("Secondo a scelta", "Segundo a elegir")), text(t("Carne di esempio\nPesce di esempio\nOpzione vegetariana", "Carne de ejemplo\nPescado de ejemplo\nOpción vegetariana"), 6.2),
    head(t("Dolce e caffè", "Postre y café")), pill(t("32 € a persona", "32 € por persona"), 8)] },
  { id: "menu-juice", cat: "menu", it: "Succhi e frullati", es: "Zumos y batidos", tags: "zumo batido smoothie fruta natural saludable licuado succo frullato frutta healthy", look: { ...green, bg: "#fff9e8", title: "pacifico", body: "poppins", accent: "#4d8a2f", soft: "#ffb347", band: 1 }, blocks: (t) => [
    title(t("Succhi e frullati", "Zumos y batidos"), 22),
    rows([t("Arancia", "Naranja"), "3,50 €"], [t("Verde", "Verde"), "4,50 €", t("Mela, spinaci, limone", "Manzana, espinacas, limón")], [t("Tropicale", "Tropical"), "4,80 €", t("Mango, ananas, cocco", "Mango, piña, coco")], [t("Frutti rossi", "Frutos rojos"), "4,80 €", t("Fragola, mirtillo, yogurt", "Fresa, arándano, yogur")]), art("leaf-single", 26)] },
  { id: "menu-suggestions", cat: "menu", it: "Fuori menù", es: "Fuera de carta", tags: "sugerencias recomendaciones chef especial temporada suggerimenti consigli specials", look: { ...mono, title: "playfair", body: "lora", frame: "line" }, blocks: (t) => [
    text(t("Lo chef consiglia", "El chef recomienda"), 6.5, { italic: true }), title(t("Fuori menù", "Fuera de carta"), 23, { gap: 2 }), art("div-diamond", 7),
    rows([t("Consiglio uno", "Sugerencia uno"), "15 €", t("Breve descrizione del piatto", "Breve descripción del plato")], [t("Consiglio due", "Sugerencia dos"), "18 €", t("Breve descrizione del piatto", "Breve descripción del plato")], [t("Consiglio tre", "Sugerencia tres"), "12 €", t("Breve descrizione del piatto", "Breve descripción del plato")])] },
  // ---------------------------------------------------------------- hotel y avisos
  { id: "sign-wifi", cat: "signs", it: "Wi-Fi gratis", es: "Wifi gratis", tags: "wi fi internet contrasena red clave habitacion clientes hotel bar password rete conexion", look: { ...mono, frame: "line" }, blocks: (t, l) => [
    { t: "icon", kind: "wifi", h: 34 }, title(t("Wi-Fi gratis", "Wifi gratis"), 24), text(also(l, "Wifi gratuït", "Free Wi-Fi"), 7, { italic: true }),
    { t: "box", label: t("Rete · Network", "Red · Xarxa · Network"), value: t("NOME-RETE", "NOMBRE-RED"), gap: 12 }, { t: "box", label: t("Password", "Contraseña · Contrasenya · Password"), value: t("la-tua-password", "tu-contraseña") }] },
  { id: "sign-climate", cat: "signs", it: "Aria condizionata", es: "Climatización", tags: "clima aire acondicionado termostato frio calor calefaccion habitacion temperatura riscaldamento hotel instrucciones", look: mono, blocks: (t, l) => [
    title(t("Climatizzazione", "Climatización"), 19), text(also(l, "Climatització", "Climate control"), 6.5, { italic: true }), art("div-dots", 6),
    steps([t("Accendi l'apparecchio", "Encienda el equipo"), also(l, "Engegueu l'aparell", "Turn the unit on")], [t("Premi M per cambiare modalità", "Pulse M para cambiar de modo"), also(l, "Premeu M per canviar de mode", "Press M to change mode")], [t("Regola la temperatura", "Ajuste la temperatura"), also(l, "Ajusteu la temperatura", "Set the temperature")]),
    text(t("Chiudi le finestre quando è acceso", "Cierre las ventanas cuando esté encendido"), 5.5, { gap: 12 })] },
  { id: "sign-dnd", cat: "signs", it: "Non disturbare", es: "No molestar", tags: "puerta habitacion silencio dormir colgador hotel camera do not disturb descanso", look: { ...gold, bg: "#1b2440", accent: "#e6c878", soft: "#7f8fc0", on: "#1b2440", title: "playfair", body: "lora", frame: "line" }, blocks: (t, l) => [
    art("moon", 62), title(t("Non disturbare", "No molestar"), 26), ...others(l, "No molesteu, si us plau", "Please do not disturb", 8)] },
  { id: "sign-clean", cat: "signs", it: "Rifare la camera", es: "Limpiar la habitación", tags: "limpieza puerta hotel pulizia camera servicio make up room colgador camarera", look: { ...sea, frame: "line" }, blocks: (t, l) => [
    art("sparkles", 56), title(t("Rifare la camera, per favore", "Por favor, arreglen la habitación"), 19), ...others(l, "Si us plau, feu l'habitació", "Please make up my room", 8)] },
  { id: "sign-reserved", cat: "signs", it: "Tavolo riservato", es: "Mesa reservada", tags: "reservado reserva cartel mesa riservato reserved prenotato restaurante", look: { ...wine, frame: "frame-filigree" }, blocks: (t, l) => [
    title(t("Riservato", "Reservado"), 30), art("div-scroll", 10), ...others(l, "Reservat", "Reserved", 10)] },
  { id: "sign-smoke", cat: "signs", it: "Vietato fumare", es: "Prohibido fumar", tags: "tabaco cigarro humo no smoking fumo divieto norma aviso", look: { ...mono, accent: "#b3261e", title: "oswald" }, blocks: (t, l) => [
    { t: "nosmoke", h: 86 }, title(t("Vietato fumare", "Prohibido fumar"), 29), ...others(l, "Prohibit fumar", "No smoking", 11), text(t("Grazie per la collaborazione", "Gracias por su colaboración"), 6, { gap: 12 })] },
  { id: "sign-pool", cat: "signs", it: "Regole della piscina", es: "Normas de la piscina", tags: "piscina bano agua verano hotel ducha horario pool rules socorrista regolamento", look: { ...sea, corners: "corner-waves", two: true, cornerSize: 0.27 }, blocks: (t, l) => [
    title(t("Piscina", "Piscina"), 26), pill("10:00 – 20:00", 8),
    list([t("Fai la doccia prima di entrare", "Dúchese antes de entrar"), also(l, "Dutxeu-vos abans d'entrar", "Shower before entering")], [t("Non correre e non tuffarti", "No corra ni se tire de cabeza"), also(l, "No correu ni salteu", "No running or diving")], [t("Niente bicchieri di vetro", "Sin vasos de cristal"), also(l, "Sense gots de vidre", "No glass")], [t("Bambini accompagnati da un adulto", "Niños acompañados de un adulto"), also(l, "Infants amb un adult", "Children with an adult")])] },
  { id: "sign-gym", cat: "signs", it: "Palestra", es: "Gimnasio", tags: "gym fitness deporte normas horario maquinas toalla sport hotel", look: { ...mono, title: "oswald", band: 2 }, blocks: (t, l) => [
    { t: "icon", kind: "gym", h: 26 }, title(t("Palestra", "Gimnasio"), 25), pill("7:00 – 23:00", 8),
    list([t("Usa l'asciugamano", "Use toalla"), also(l, "Feu servir tovallola", "Use a towel")], [t("Rimetti a posto i pesi", "Deje las pesas en su sitio"), also(l, "Endreceu els pesos", "Put the weights back")], [t("Pulisci le macchine dopo l'uso", "Limpie las máquinas al acabar"), also(l, "Netegeu les màquines", "Wipe the machines")])] },
  { id: "sign-breakfast", cat: "signs", it: "Orario colazione", es: "Horario del desayuno", tags: "cafe hotel buffet bufet manana horarios colazione breakfast hours comedor", look: { ...sunny, title: "playfair", body: "lora", frame: "frame-round" }, blocks: (t, l) => [
    { t: "icon", kind: "coffee", h: 28 }, title(t("Colazione", "Desayuno"), 24), text(also(l, "Esmorzar", "Breakfast"), 7, { italic: true }), art("div-wave", 7),
    text(t("Da lunedì a venerdì", "De lunes a viernes"), 6.5), title("7:00 – 10:30", 13, { gap: 2 }), text(t("Sabato e domenica", "Sábados y domingos"), 6.5, { gap: 8 }), title("7:30 – 11:00", 13, { gap: 2 })] },
  { id: "sign-checkout", cat: "signs", it: "Check-in e check-out", es: "Entrada y salida", tags: "check in out checkin checkout recepcion hora hotel habitacion llaves reception orari", look: { ...gold, title: "cormorant", frame: "line" }, blocks: (t, l) => [
    title(t("Benvenuti", "Bienvenidos"), 27), text(also(l, "Benvinguts", "Welcome"), 7.5, { italic: true }), art("div-deco", 9),
    text("Check-in", 9), title("15:00", 22, { gap: 1 }), text("Check-out", 9, { gap: 9 }), title("12:00", 22, { gap: 1 }), text(t("Reception aperta 24 ore", "Recepción abierta 24 horas"), 6.5, { gap: 11 })] },
  { id: "sign-phones", cat: "signs", it: "Telefoni utili", es: "Teléfonos útiles", tags: "telefono recepcion habitacion emergencias 112 contacto numeros phone hotel numeri", look: mono, blocks: (t, l) => [
    { t: "icon", kind: "phone", h: 20 }, title(t("Telefoni utili", "Teléfonos útiles"), 19), text(also(l, "Telèfons útils", "Useful numbers"), 6.5, { italic: true }), art("div-double", 5),
    rows([t("Reception", "Recepción"), "9", "Reception"], [t("Ristorante", "Restaurante"), "101", "Restaurant"], [t("Servizio in camera", "Servicio de habitaciones"), "102", "Room service"], [t("Emergenze", "Emergencias"), "112", "Emergency"])] },
  { id: "sign-wc", cat: "signs", it: "Bagni", es: "Aseos", tags: "bano wc servicios lavabo toilette bagno indicacion flecha direccion", look: { ...mono, band: 0 }, blocks: (t, l) => [
    title(t("Bagni", "Aseos"), 40), ...others(l, "Lavabos", "Toilets", 12), art("arrow-straight", 44, 14)] },
  { id: "sign-closed", cat: "signs", it: "Chiuso per ferie", es: "Cerrado por vacaciones", tags: "vacaciones cerrado cierre agosto descanso fiesta chiusura closed festivo verano local", look: { ...sunny, back: "sun" }, blocks: (t, l) => [
    art("palm", 58), title(t("Chiuso per ferie", "Cerrado por vacaciones"), 23), ...others(l, "Tancat per vacances", "Closed for holidays"), pill(t("Dal 1 al 15 agosto", "Del 1 al 15 de agosto"), 7.5), text(t("Ci vediamo presto!", "¡Nos vemos a la vuelta!"), 7, { gap: 9 })] },
  { id: "sign-welcome", cat: "signs", it: "Benvenuti in camera", es: "Bienvenida a la habitación", tags: "bienvenida bienvenidos huesped carta hotel recepcion welcome benvenuto ospite estancia", look: { ...olive, title: "cormorant" }, blocks: (t, l) => [
    art("laurel", 38), title(t("Benvenuti", "Bienvenidos"), 26), ...others(l, "Benvinguts", "Welcome", 8), art("div-branch", 9),
    text(t("Grazie per averci scelto. Per qualsiasi necessità, chiama la reception al 9.", "Gracias por elegirnos. Para cualquier cosa que necesite, llame a recepción al 9."), 6.5, { gap: 9 })] },
  { id: "sign-parking", cat: "signs", it: "Parcheggio clienti", es: "Aparcamiento de clientes", tags: "parking coche aparcar garaje vado plaza parcheggio auto clientes", look: { ...navy, card: undefined, bg: "#1f5fb0", ink: "#ffffff", accent: "#ffffff", soft: "#bcd8f7", on: "#1f5fb0" }, blocks: (t, l) => [
    title("P", 92), title(t("Solo clienti", "Solo clientes"), 22), ...others(l, "Només clients", "Customers only", 9), art("arrow-straight", 32, 10)] },
  { id: "sign-elevator", cat: "signs", it: "Ascensore fuori servizio", es: "Ascensor averiado", tags: "averia fuera de servicio no funciona roto mantenimiento guasto ascensore out of order escaleras", look: { ...pop, bg: "#ffcf33", accent: "#1a1a1a", ink: "#1a1a1a", soft: "#c98a00", title: "oswald" }, blocks: (t, l) => [
    art("exclaim", 58), title(t("Ascensore fuori servizio", "Ascensor fuera de servicio"), 23), ...others(l, "Ascensor fora de servei", "Lift out of order", 9), text(t("Usa le scale. Ci scusiamo per il disagio.", "Utilice las escaleras. Disculpe las molestias."), 6.5, { gap: 11 })] },
  { id: "sign-towels", cat: "signs", it: "Riutilizza gli asciugamani", es: "Reutilice las toallas", tags: "toalla medio ambiente agua ecologico sostenible bano hotel ambiente asciugamano towels eco", look: { ...green, corners: "corner-leaves" }, blocks: (t, l) => [
    art("leaf-single", 32), title(t("Aiutaci a risparmiare acqua", "Ayúdenos a ahorrar agua"), 17),
    list([t("Appeso: lo riuso", "Colgada: la vuelvo a usar"), also(l, "Penjada: la torno a usar", "Hung up: I'll reuse it")], [t("A terra: da cambiare", "En el suelo: cámbienla"), also(l, "A terra: canvieu-la", "On the floor: change it")]), text(t("Grazie!", "¡Gracias!"), 8, { gap: 10 })] },
  { id: "sign-silence", cat: "signs", it: "Silenzio, per favore", es: "Silencio, por favor", tags: "silencio ruido noche descanso pasillo hotel quiet silenzio rumore vecinos", look: { ...lilac, bg: "#2b2347", ink: "#efe8ff", accent: "#cbb2ff", soft: "#8a78c4", on: "#2b2347", title: "josefin" }, blocks: (t, l) => [
    art("moon", 50), title(t("Silenzio, per favore", "Silencio, por favor"), 23), pill("23:00 – 8:00", 9), ...others(l, "Silenci, si us plau", "Quiet, please", 8)] },
  { id: "sign-staff", cat: "signs", it: "Solo personale", es: "Solo personal autorizado", tags: "privado prohibido el paso acceso cocina almacen staff only privato vietato ingresso", look: { ...mono, accent: "#b3261e", title: "oswald", band: 1 }, blocks: (t, l) => [
    title(t("Vietato l'accesso", "Prohibido el paso"), 27), text(t("Solo personale autorizzato", "Solo personal autorizado"), 12, { bold: true, gap: 10 }), ...others(l, "Només personal autoritzat", "Staff only", 8.5)] },
  { id: "sign-hands", cat: "signs", it: "Lavati le mani", es: "Lávese las manos", tags: "higiene manos jabon bano aseo cocina limpieza igiene sapone wash hands", look: { ...sky, title: "poppins", card: "#ffffff", bg: "#2f8fb3" }, blocks: (t, l) => [
    title(t("Lavati le mani", "Lávese las manos"), 19), text(also(l, "Renteu-vos les mans", "Wash your hands"), 6, { italic: true, gap: 3 }),
    steps([t("Bagna le mani", "Mójese las manos"), also(l, "Mulleu-vos les mans", "Wet your hands")], [t("Insapona per 20 secondi", "Enjabónese 20 segundos"), also(l, "Ensaboneu-vos 20 segons", "Soap for 20 seconds")], [t("Risciacqua bene", "Aclárese bien"), also(l, "Esbandiu bé", "Rinse well")], [t("Asciuga con carta", "Séquese con papel"), also(l, "Eixugueu-vos amb paper", "Dry with paper")])] },
  { id: "sign-dogs", cat: "signs", it: "Animali benvenuti", es: "Se admiten mascotas", tags: "perro perros mascota gato animales cane cani pet friendly dogs bienvenidos", look: { ...coffee, title: "pacifico", body: "poppins", bg: "#fdf1dd" }, blocks: (t, l) => [
    art("heart", 54), title(t("Animali benvenuti", "Mascotas bienvenidas"), 22), ...others(l, "Mascotes benvingudes", "Pets welcome", 9), text(t("Sempre al guinzaglio, per favore", "Siempre con correa, por favor"), 6.5, { gap: 10 })] },
  { id: "sign-wait", cat: "signs", it: "Attendi qui", es: "Espere aquí", tags: "esperar sentar camarero entrada cola turno mesa aspettare please wait seated fila", look: { ...terra, title: "playfair", body: "lora" }, blocks: (t, l) => [
    title(t("Attendi qui, per favore", "Espere aquí, por favor"), 22), art("div-swash", 10), text(t("Ti accompagniamo subito al tavolo", "Enseguida le acompañamos a su mesa"), 8), ...others(l, "Espereu aquí, si us plau", "Please wait to be seated", 7.5)] },
  { id: "sign-camera", cat: "signs", it: "Area videosorvegliata", es: "Zona videovigilada", tags: "camara camaras seguridad video vigilancia grabacion telecamera cctv", look: { ...pop, bg: "#ffd93b", accent: "#17171c", ink: "#17171c", soft: "#b88f00", title: "oswald", frame: "line" }, blocks: (t, l) => [
    art("shield", 58), title(t("Area videosorvegliata", "Zona videovigilada"), 23), ...others(l, "Àrea videovigilada", "CCTV in operation", 8.5), text(t("Responsabile: NOME · Contatto: EMAIL", "Responsable: NOMBRE · Contacto: EMAIL"), 5.5, { gap: 11 })] },
  // ---------------------------------------------------------------- eventos y fiestas
  { id: "ev-newyear", cat: "events", it: "Cenone di Capodanno", es: "Menú de Nochevieja", tags: "fin de ano ano nuevo cap d any uvas fiesta cena gala brindis capodanno new year 31 diciembre", look: { ...gold, corners: "corner-stars" }, blocks: (t) => [
    art("cheers", 32), title(t("Cenone di Capodanno", "Cena de Nochevieja"), 18), art("div-stars", 8),
    ...[t("Aperitivo di benvenuto", "Aperitivo de bienvenida"), t("Antipasto di mare", "Entrante de mar"), t("Secondo di carne", "Segundo de carne"), t("Dolce di festa", "Postre de fiesta"), t("Brindisi di mezzanotte", "Uvas y brindis")].map((s) => text(s, 8, { gap: 5 })),
    pill(t("85 € a persona", "85 € por persona"), 8)] },
  { id: "ev-xmas", cat: "events", it: "Menù di Natale", es: "Menú de Navidad", tags: "navidad nadal natale christmas comida fiesta diciembre san esteban reyes empresa", look: { ...xmas, top: "lights", corners: undefined }, blocks: (t) => [
    title(t("Buon Natale", "Feliz Navidad"), 25), art("div-branch", 10),
    ...[t("Brodo di Natale", "Sopa de Navidad"), t("Arrosto della casa", "Asado de la casa"), t("Verdure al forno", "Verduras al horno"), t("Dolci natalizi", "Turrones y dulces")].map((s) => text(s, 8, { gap: 5 })),
    art("bow", 24, 10), text(t("45 € a persona · Prenota il tuo tavolo", "45 € por persona · Reserva tu mesa"), 6, { italic: true })] },
  { id: "ev-valentine", cat: "events", it: "Cena di San Valentino", es: "Cena de San Valentín", tags: "amor corazon enamorados pareja febrero romantico valentine cuore romantica", look: { ...rose, corners: "corner-flower", two: true, cornerSize: 0.34 }, blocks: (t) => [
    art("heart-line", 34), title(t("San Valentino", "San Valentín"), 32), text(t("Una cena per due", "Una cena para dos"), 9, { italic: true }), art("div-heart", 9),
    text(t("Aperitivo · Antipasto da condividere\nSecondo a scelta · Dolce per due", "Aperitivo · Entrante para compartir\nSegundo a elegir · Postre para dos"), 7.5), pill(t("70 € a coppia", "70 € por pareja"), 8.5)] },
  { id: "ev-music", cat: "events", it: "Musica dal vivo", es: "Música en directo", tags: "concierto banda dj noche fiesta cartel live music concerto jazz actuacion", look: { ...night, back: "burst" }, blocks: (t) => [
    text(t("Venerdì 20 · 21:00", "Viernes 20 · 21:00"), 9, { bold: true }), title(t("Musica dal vivo", "Música en directo"), 46), art("stars-line", 14), text(t("Nome dell'artista", "Nombre del artista"), 13, { bold: true, fill: "soft" }), pill(t("Ingresso libero", "Entrada libre"), 8)] },
  { id: "ev-party", cat: "events", it: "Festa", es: "Fiesta", tags: "discoteca dj noche baile party disco cartel evento copas ballo", look: { ...night, bg: "#0d0f2b", bgTo: "#7a1e6b" }, blocks: (t) => [
    art("disco-ball", 82), title("PARTY NIGHT", 48), text(t("Sabato 21 · dalle 22:00", "Sábado 21 · desde las 22:00"), 9, { bold: true }), text(t("DJ, musica e cocktail", "DJ, música y cócteles"), 8, { fill: "soft" })] },
  { id: "ev-birthday", cat: "events", it: "Compleanno", es: "Cumpleaños", tags: "feliz invitacion tarta globos aniversario fiesta birthday torta auguri regalo", look: { ...sunny, bg: "#fff7f2", accent: "#cf4f6d", soft: "#ffc75a", ink: "#40232c", back: "confetti" }, blocks: (t) => [
    art("balloons", 62), title(t("Buon compleanno!", "¡Feliz cumpleaños!"), 24), text(t("Nome", "Nombre"), 13, { bold: true }), text(t("Sabato 12 · 18:00 · Il nostro locale", "Sábado 12 · 18:00 · Nuestro local"), 6.5)] },
  { id: "ev-wedding", cat: "events", it: "Menù di nozze", es: "Minuta de boda", tags: "boda matrimonio casamiento novios banquete minuta invitados elegante wedding sposi flores", look: { ...green, bg: "#fdfcf7", title: "greatvibes", body: "cormorant", frame: "frame-floral" }, blocks: (t) => [
    title("Anna & Marc", 20), text(t("12 settembre", "12 de septiembre"), 7, { italic: true }), art("div-flower", 9),
    ...[t("Aperitivo in giardino", "Aperitivo en el jardín"), t("Antipasto", "Entrante"), t("Pesce", "Pescado"), t("Carne", "Carne"), t("Torta nuziale", "Tarta nupcial")].map((s) => text(s, 8, { gap: 5 }))] },
  { id: "ev-communion", cat: "events", it: "Battesimo e comunione", es: "Bautizo y comunión", tags: "bautizo comunion celebracion familia recuerdo minuta iglesia nino nina battesimo cresima", look: { ...sea, bg: "#fbfdfd", title: "dancing", body: "cormorant", frame: "frame-dots" }, blocks: (t) => [
    title(t("La mia prima comunione", "Mi primera comunión"), 20), art("div-branch", 9), text(t("Nome", "Nombre"), 13), text(t("Domenica 10 maggio", "Domingo, 10 de mayo"), 7, { italic: true }), art("laurel", 44, 9), text(t("Grazie per essere con noi", "Gracias por acompañarnos"), 7)] },
  { id: "ev-halloween", cat: "events", it: "Halloween", es: "Halloween", tags: "terror octubre castanada disfraces noche fiesta calabaza ottobre", look: { ...night, bg: "#17120f", bgTo: "#4a1d0a", accent: "#ff8a2b", soft: "#a98bd6", on: "#17120f" }, blocks: (t) => [
    art("moon", 66), title("Halloween", 50), text(t("31 ottobre · dalle 20:00", "31 de octubre · desde las 20:00"), 9, { bold: true }), text(t("Menù speciale e premio al miglior costume", "Menú especial y premio al mejor disfraz"), 7, { fill: "soft" })] },
  { id: "ev-kings", cat: "events", it: "Befana", es: "Reyes Magos", tags: "reyes roscon epifania 6 enero ninos regalos cabalgata epifania navidad befana", look: { ...night, title: "playfair", body: "lora", accent: "#f2c75c", soft: "#b79cf0", back: "stars-scatter" }, blocks: (t) => [
    art("crown", 46), title(t("Arriva la Befana", "Llegan los Reyes Magos"), 23), text(t("6 gennaio", "6 de enero"), 9, { italic: true }), text(t("Colazione con dolci e sorprese per i bambini", "Desayuno con roscón y sorpresas para los niños"), 7), pill(t("Prenota ora", "Reserva ya"), 8)] },
  { id: "ev-carnival", cat: "events", it: "Carnevale", es: "Carnaval", tags: "disfraz mascara febrero fiesta comparsa carnevale maschera confeti carnestoltes", look: { ...pop, bg: "#5b2a86", ink: "#ffffff", accent: "#ffd23f", soft: "#ff5d8f", on: "#5b2a86", back: "confetti" }, blocks: (t) => [
    art("party-popper", 62), title(t("Carnevale", "Carnaval"), 52), text(t("Sabato 14 · dalle 21:00", "Sábado 14 · desde las 21:00"), 9, { bold: true }), text(t("Vieni in maschera: prima bibita gratis", "Ven con disfraz: primera copa gratis"), 7, { fill: "soft" })] },
  { id: "ev-mother", cat: "events", it: "Festa della mamma", es: "Día de la Madre", tags: "madre mama mayo familia mare flores comida mamma mother", look: { ...rose, bg: "#fff6f3", title: "satisfy", body: "raleway", soft: "#f3b7a8", corners: "corner-flower" }, blocks: (t) => [
    art("flowers-trio", 46), title(t("Auguri, mamma!", "¡Feliz Día de la Madre!"), 21), text(t("Menù speciale di domenica", "Menú especial este domingo"), 7), pill(t("29 € · Con un fiore in regalo", "29 € · Con una flor de regalo"), 6.5)] },
  { id: "ev-father", cat: "events", it: "Festa del papà", es: "Día del Padre", tags: "padre papa marzo san jose familia pare comida papa father", look: { ...navy, title: "abril", body: "raleway" }, blocks: (t) => [
    art("star-5", 40), title(t("Auguri, papà!", "¡Feliz Día del Padre!"), 21), art("div-stars", 8), text(t("Menù speciale per tutta la famiglia", "Menú especial para toda la familia"), 7), pill(t("25 € a persona", "25 € por persona"), 8)] },
  { id: "ev-tasting", cat: "events", it: "Degustazione di vini", es: "Cata de vinos", tags: "cata vino maridaje sumiller bodega queso degustazione sommelier wine tasting", look: { ...wine, bg: "#4a1020", ink: "#fbeee6", accent: "#e2b56a", soft: "#b0606c", on: "#4a1020", frame: "line" }, blocks: (t) => [
    art("bottle", 58), title(t("Degustazione di vini", "Cata de vinos"), 23), text(t("Giovedì 18 · 19:30", "Jueves 18 · 19:30"), 9, { bold: true }), text(t("5 vini, 5 assaggi e un sommelier", "5 vinos, 5 bocados y un sumiller"), 7, { italic: true }), pill(t("35 € · Posti limitati", "35 € · Plazas limitadas"), 7)] },
  { id: "ev-match", cat: "events", it: "Partita in diretta", es: "Partido en directo", tags: "futbol deporte pantalla liga champions partit calcio partita sport bar football tele", look: { ...green, bg: "#14532d", bgTo: "#0b2f1a", ink: "#ffffff", accent: "#ffffff", soft: "#ffd84a", on: "#14532d", title: "oswald", body: "montserrat" }, blocks: (t) => [
    text(t("In diretta sul maxischermo", "En directo en pantalla grande"), 7.5, { fill: "soft", bold: true }), title(t("Squadra A\nvs\nSquadra B", "Equipo A\nvs\nEquipo B"), 30), pill(t("Domenica · 21:00", "Domingo · 21:00"), 9), text(t("Birra + panino 7 €", "Cerveza + bocadillo 7 €"), 8)] },
  { id: "ev-karaoke", cat: "events", it: "Karaoke", es: "Karaoke", tags: "cantar musica microfono noche canzoni cantare fiesta amigos", look: { ...night, bg: "#240046", bgTo: "#0b2a6b", accent: "#5cf2e3", soft: "#ff7ad9", on: "#240046", back: "disco-ball" }, blocks: (t) => [
    art("sparkles", 42), title("KARAOKE", 58), text(t("Ogni giovedì · 22:00", "Todos los jueves · 22:00"), 9, { bold: true }), text(t("Canta e la prima bibita la offriamo noi", "Canta y a la primera invitamos nosotros"), 7, { fill: "soft" })] },
  { id: "ev-babyshower", cat: "events", it: "Baby shower", es: "Baby shower", tags: "bebe nacimiento embarazo bimbo fiesta nacido nascita celebracion", look: { ...sky, title: "dancing", back: "cloud" }, blocks: (t) => [
    art("cloud", 40), title("Baby shower", 27), text(t("Festeggiamo l'arrivo di", "Celebramos la llegada de"), 7), text(t("Nome", "Nombre"), 14, { bold: true }), text(t("Sabato 5 · 17:00", "Sábado 5 · 17:00"), 7.5)] },
  { id: "ev-anniversary", cat: "events", it: "Anniversario", es: "Aniversario", tags: "aniversario bodas de oro plata pareja celebracion anos local cumple anniversario", look: { ...gold, frame: "frame-deco", title: "cormorant" }, blocks: (t) => [
    title("25", 52), text(t("anni insieme", "años juntos"), 10, { italic: true }), art("div-diamond", 8), text(t("Festeggia con noi", "Celébralo con nosotros"), 8), text(t("Venerdì 9 · 20:00", "Viernes 9 · 20:00"), 7.5)] },
  { id: "ev-graduation", cat: "events", it: "Laurea", es: "Graduación", tags: "graduacion fin de curso universidad estudiantes orla cena laurea diploma scuola", look: { ...navy, card: undefined, bg: "#0f1f3d", ink: "#ffffff", accent: "#e8c15c", soft: "#6f8fc7", on: "#0f1f3d", title: "cinzel", body: "raleway", corners: "corner-stars" }, blocks: (t) => [
    art("laurel", 44), title(t("Congratulazioni!", "¡Enhorabuena!"), 19), text(t("Cena di laurea", "Cena de graduación"), 9), text(t("Classe 20__", "Promoción 20__"), 7, { italic: true }), pill(t("Venerdì 26 · 21:00", "Viernes 26 · 21:00"), 7)] },
  { id: "ev-sanjuan", cat: "events", it: "Festa di San Giovanni", es: "Verbena de San Juan", tags: "sant joan hoguera coca verano 23 junio fuego petardos playa estate", look: { ...night, bg: "#0c1b3a", bgTo: "#b2431d", accent: "#ffc145", soft: "#ff8d5c", on: "#0c1b3a", title: "pacifico", body: "poppins" }, blocks: (t) => [
    art("fireworks", 66), title(t("San Giovanni", "Verbena de San Juan"), 24), text(t("23 giugno · dalle 21:00", "23 de junio · desde las 21:00"), 8.5, { bold: true }), text(t("Cena, dolci, brindisi e musica", "Cena, coca, cava y música"), 7)] },
  // ---------------------------------------------------------------- ofertas y local
  { id: "pr-happy", cat: "promo", it: "Happy hour", es: "Happy hour", tags: "oferta copas cerveza 2x1 bar tarde hora feliz aperitivo birra sconto", look: { ...sunny, corners: "corner-quarter", two: true, cornerSize: 0.32 }, blocks: (t) => [
    title("Happy hour", 30), art("cheers", 58), title("2 × 1", 32), text(t("Tutti i giorni dalle 18:00 alle 20:00", "Todos los días de 18:00 a 20:00"), 7.5, { bold: true }), text(t("Birre, vini e spritz", "Cervezas, vinos y combinados"), 6.5)] },
  { id: "pr-offer", cat: "promo", it: "Offerta speciale", es: "Oferta especial", tags: "descuento rebajas promocion precio sconto saldi cartel tienda sale", look: { ...mono, bg: "#ffd84a", accent: "#c22a1e", soft: "#151515", title: "bebas", body: "poppins" }, blocks: (t) => [
    text(t("Offerta speciale", "Oferta especial"), 11, { bold: true }), title("-20\u00a0%", 88), text(t("su tutta la carta", "en toda la carta"), 11, { bold: true }), art("div-zigzag", 9), text(t("Valido fino al 31 del mese", "Válido hasta el 31 de este mes"), 6.5)] },
  { id: "pr-job", cat: "promo", it: "Cercasi personale", es: "Se busca personal", tags: "trabajo empleo camarero cocinero contratar lavoro cameriere hiring vacante equipo", look: { ...sea, title: "poppins", body: "poppins", band: 2 }, blocks: (t) => [
    text(t("Unisciti alla squadra", "Únete al equipo"), 7), title(t("Cerchiamo personale", "Buscamos personal"), 19, { gap: 2 }),
    list([t("Camerieri di sala", "Camareros de sala"), t("Tempo pieno o parziale", "Jornada completa o parcial")], [t("Aiuto cuoco", "Ayudante de cocina"), t("Anche senza esperienza", "También sin experiencia")], [t("Fine settimana", "Fines de semana"), t("Turni flessibili", "Turnos flexibles")]),
    pill(t("Lascia qui il tuo CV", "Deja aquí tu currículum"), 7)] },
  { id: "pr-hours", cat: "promo", it: "Orario di apertura", es: "Horario de apertura", tags: "abierto cerrado horarios puerta tienda local aperto chiuso opening hours", look: { ...mono, title: "playfair", body: "lora", frame: "line" }, blocks: (t) => [
    title(t("Orario", "Horario"), 27), art("div-chevrons", 8),
    rows([t("Lunedì", "Lunes"), t("Chiuso", "Cerrado")], ...([["Martedì", "Martes"], ["Mercoledì", "Miércoles"], ["Giovedì", "Jueves"], ["Venerdì", "Viernes"], ["Sabato", "Sábado"], ["Domenica", "Domingo"]] as const).map(([i, e]) => [t(i, e), "12 – 23 h"] as const))] },
  { id: "pr-gift", cat: "promo", it: "Buono regalo", es: "Tarjeta regalo", tags: "vale cheque bono regalo gift voucher navidad dono cena para dos", look: { ...wine, title: "greatvibes", frame: "line" }, blocks: (t) => [
    art("gift", 44), title(t("Buono regalo", "Tarjeta regalo"), 29), text(t("Una cena per due persone", "Una cena para dos personas"), 8), art("div-swash", 9), text(t("Per: ____________________\nDa: ____________________", "Para: ____________________\nDe: ____________________"), 7), text(t("Valido 6 mesi", "Válido 6 meses"), 5.5, { italic: true })] },
  { id: "pr-thanks", cat: "promo", it: "Grazie della visita", es: "Gracias por su visita", tags: "gracias opinion resena clientes despedida thank you grazie recensione google", look: { ...rose, title: "dancing", frame: "line" }, blocks: (t, l) => [
    art("heart", 40), title(t("Grazie!", "¡Gracias!"), 34), ...others(l, "Gràcies per la vostra visita", "Thank you for your visit", 8.5), art("div-dots-row", 5, 9), text(t("Ti è piaciuto? Lasciaci una recensione", "¿Le ha gustado? Déjenos una reseña"), 7)] },
  { id: "pr-allergens", cat: "promo", it: "Avviso allergeni", es: "Aviso de alérgenos", tags: "alergia alergenos gluten intolerancia sanidad normativa allergie celiaco lactosa allergens aviso", look: mono, blocks: (t, l) => [
    art("doodle-speech", 46), title(t("Allergie o intolleranze?", "¿Alergias o intolerancias?"), 20), text(t("Chiedi al nostro personale: abbiamo le informazioni su tutti i piatti.", "Pregunte a nuestro personal: tenemos la información de todos los platos."), 8, { gap: 8 }), ...others(l, "Al·lèrgies? Pregunteu al nostre personal", "Allergies? Please ask our staff", 6.5)] },
  { id: "pr-terrace", cat: "promo", it: "Terrazza aperta", es: "Terraza abierta", tags: "verano sol exterior estate playa terraza aire libre estiva chill", look: { ...green, title: "pacifico", corners: "corner-branch", cornerSize: 0.32, two: true }, blocks: (t) => [
    art("sun", 48), title(t("Terrazza aperta", "Terraza abierta"), 24), text(t("Pranzi, aperitivi e cene all'aperto", "Comidas, aperitivos y cenas al aire libre"), 7.5), pill(t("Tutti i giorni", "Todos los días"), 8)] },
  { id: "pr-delivery", cat: "promo", it: "Asporto e consegna", es: "Para llevar y a domicilio", tags: "domicilio reparto take away delivery pedido llevar telefono asporto consegna encargo", look: { ...terra, title: "poppins", body: "poppins" }, blocks: (t) => [
    { t: "icon", kind: "phone", h: 24 }, title(t("Anche a casa tua", "También en tu casa"), 21), text(t("Asporto e consegna a domicilio", "Para llevar y a domicilio"), 7), { t: "box", label: t("Ordina al", "Pide al"), value: "600 000 000", gap: 10 }, text(t("Tutti i giorni, 13:00 – 16:00 e 20:00 – 23:00", "Todos los días, 13:00 – 16:00 y 20:00 – 23:00"), 5.5)] },
  { id: "pr-loyalty", cat: "promo", it: "Tessera fedeltà", es: "Tarjeta de fidelidad", tags: "sellos fidelizacion cliente cafe gratis puntos timbri fedelta loyalty stamp", look: { ...coffee, frame: "line" }, blocks: (t) => [
    title(t("Il decimo lo offriamo noi", "El décimo, invita la casa"), 19), text(t("Un timbro per ogni caffè", "Un sello por cada café"), 6.5), text("○\u00a0\u00a0○\u00a0\u00a0○\u00a0\u00a0○\u00a0\u00a0○", 20, { fill: "accent", gap: 9 }), text("○\u00a0\u00a0○\u00a0\u00a0○\u00a0\u00a0○\u00a0\u00a0★", 20, { fill: "accent", gap: 2 })] },
  { id: "pr-opening", cat: "promo", it: "Prossima apertura", es: "Próxima apertura", tags: "inauguracion nuevo local abrimos pronto apertura inaugurazione coming soon opening", look: { ...mono, bg: "#101820", ink: "#ffffff", accent: "#fee715", soft: "#8e9aa5", on: "#101820", title: "abril", body: "raleway", frame: "line" }, blocks: (t) => [
    text(t("Molto presto", "Muy pronto"), 9, { italic: true }), title(t("Apriamo!", "¡Abrimos!"), 34), art("burst", 48), text(t("Inaugurazione: 1 marzo", "Inauguración: 1 de marzo"), 8, { bold: true }), text(t("Ti aspettiamo per un brindisi", "Te esperamos para brindar"), 6.5)] },
  { id: "pr-dayoffer", cat: "promo", it: "Offerta del giorno", es: "Oferta del día", tags: "promocion precio plato especial hoy barato sconto promo daily deal", look: { ...pop }, blocks: (t) => [
    title(t("Solo oggi", "Solo hoy"), 34), art("star-round", 46), text(t("Piatto + bibita + caffè", "Plato + bebida + café"), 9, { bold: true }), title("9,90 €", 44)] },
  { id: "pr-review", cat: "promo", it: "Lasciaci una recensione", es: "Déjanos tu opinión", tags: "resena google tripadvisor estrellas opinion valoracion recensione review", look: { ...sky, title: "poppins", card: "#ffffff", bg: "#0f6f95" }, blocks: (t, l) => [
    art("stars-line", 20), title(t("Ti è piaciuto?", "¿Te ha gustado?"), 22), text(t("Raccontalo in una recensione: ci aiuti moltissimo", "Cuéntalo en una reseña: nos ayudas muchísimo"), 7.5), ...others(l, "Deixa'ns la teva opinió", "Leave us a review", 6.5), { t: "box", label: t("Incolla qui il tuo codice QR o link", "Pon aquí tu código QR o enlace"), value: "tu-enlace.com", gap: 10 }] },
  { id: "pr-social", cat: "promo", it: "Seguici sui social", es: "Síguenos en redes", tags: "instagram facebook tiktok redes sociales social seguir hashtag foto", look: { ...lilac, bg: "#7b2ff7", bgTo: "#f1476f", ink: "#ffffff", accent: "#ffffff", soft: "#ffd36b", on: "#7b2ff7", title: "poppins", body: "poppins" }, blocks: (t) => [
    art("heart-line", 46), title(t("Seguici!", "¡Síguenos!"), 28), pill(t("@iltuolocale", "@tulocal"), 10), text(t("Tagga la tua foto e partecipa al sorteggio di una cena", "Etiquétanos en tu foto y entra en el sorteo de una cena"), 7)] },
  { id: "pr-payment", cat: "promo", it: "Metodi di pagamento", es: "Formas de pago", tags: "tarjeta efectivo bizum pagar cobro minimo carta contanti pagamento card cash", look: { ...mono, title: "montserrat", body: "montserrat", band: 1 }, blocks: (t, l) => [
    title(t("Pagamenti", "Formas de pago"), 19), list([t("Contanti", "Efectivo"), also(l, "Efectiu", "Cash")], [t("Carta", "Tarjeta"), also(l, "Targeta", "Card")], [t("Telefono e orologio", "Móvil y reloj"), also(l, "Mòbil i rellotge", "Phone and watch")]), text(t("Importo minimo con carta: 5 €", "Importe mínimo con tarjeta: 5 €"), 5.5, { gap: 10 })] },
  { id: "pr-raffle", cat: "promo", it: "Lotteria", es: "Sorteo", tags: "rifa premio concurso cesta navidad loteria boleto lotteria estrazione vincere raffle", look: { ...xmas, bg: "#8f1d2c", accent: "#ffd98a", soft: "#e9707a", on: "#8f1d2c", frame: "line" }, blocks: (t) => [
    art("gift", 48), title(t("Grande lotteria", "Gran sorteo"), 26), text(t("Partecipa con ogni acquisto di 20 €", "Participa por cada compra de 20 €"), 7.5), text(t("Premio: una cena per quattro", "Premio: una cena para cuatro"), 8, { bold: true }), pill(t("Estrazione: 22 dicembre", "Sorteo: 22 de diciembre"), 7)] },
  { id: "pr-local", cat: "promo", it: "Prodotti locali", es: "Producto de proximidad", tags: "km 0 kilometro cero local huerta fresco mercado temporada proximitat bio territorio", look: { ...olive, card: undefined, bg: "#f7f3e3", frame: "frame-stitch" }, blocks: (t) => [
    art("wheat", 48), title(t("Prodotti del territorio", "Producto de proximidad"), 18), text(t("Lavoriamo con produttori della zona e verdure di stagione", "Trabajamos con productores de la zona y verdura de temporada"), 7), art("div-leaves", 9), text(t("Chiedi da dove viene ogni piatto", "Pregunta de dónde viene cada plato"), 6, { italic: true })] },
  { id: "pr-student", cat: "promo", it: "Sconto studenti", es: "Descuento para estudiantes", tags: "joven universidad carnet rebaja estudiante alumno sconto student discount", look: { ...navy, card: undefined, bg: "#e9f0ff", accent: "#2347c5", soft: "#ff9f43", title: "bebas", body: "poppins", corners: "corner-dots", two: true, cornerSize: 0.32 }, blocks: (t) => [
    text(t("Studenti", "Estudiantes"), 12, { bold: true }), title("-10\u00a0%", 82), text(t("Mostra la tua tessera universitaria", "Enseña tu carnet de estudiante"), 7.5), pill(t("Da lunedì a giovedì", "De lunes a jueves"), 7.5)] },
];

export const makePage = (x: Template, paper: Paper, lang: L, measure: Measure): El[] => buildLibrary(x.look, x.blocks((it, es) => (lang === "es" ? es : it), lang), paper, measure);

// Se busca en los dos idiomas a la vez, por el nombre, las palabras asociadas y la categoría
const INDEX = LIBRARY.map((x) => {
  const c = LIBRARY_CATS.find((k) => k.id === x.cat)!;
  return { name: `${x.it} ${x.es}`, tags: `${x.tags} ${c.it} ${c.es}` };
});
export const findTemplates = (q: string, cat: string): Template[] => searchLibrary(q, INDEX).map((i) => LIBRARY[i]).filter((x) => !cat || x.cat === cat);
