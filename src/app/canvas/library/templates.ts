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
];

export const makePage = (x: Template, paper: Paper, lang: L, measure: Measure): El[] => buildLibrary(x.look, x.blocks((it, es) => (lang === "es" ? es : it), lang), paper, measure);

// Se busca en los dos idiomas a la vez, por el nombre, las palabras asociadas y la categoría
const INDEX = LIBRARY.map((x) => {
  const c = LIBRARY_CATS.find((k) => k.id === x.cat)!;
  return { name: `${x.it} ${x.es}`, tags: `${x.tags} ${c.it} ${c.es}` };
});
export const findTemplates = (q: string, cat: string): Template[] => searchLibrary(q, INDEX).map((i) => LIBRARY[i]).filter((x) => !cat || x.cat === cat);
