import type { Metadata, Viewport } from "next";
import { Abril_Fatface, Amatic_SC, Bebas_Neue, Bodoni_Moda, Caveat, Cinzel, Cormorant_Garamond, Dancing_Script, DM_Serif_Display, EB_Garamond, Great_Vibes, IBM_Plex_Sans, Josefin_Sans, Jost, Libre_Baskerville, Lora, Montserrat, Oswald, Pacifico, Playfair_Display, Poppins, Quicksand, Raleway, Satisfy, Titillium_Web } from "next/font/google";
import "./globals.css";
import { ConfirmHost } from "./confirmDialog";

// Letra de la interfaz del editor
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const bodoni = Bodoni_Moda({ variable: "--font-bodoni", subsets: ["latin"], style: ["normal", "italic"] });
const titillium = Titillium_Web({
  variable: "--font-titillium",
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  style: ["normal", "italic"],
});
// Tipos de letra que se pueden elegir en el menú
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], style: ["normal", "italic"] });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], style: ["normal", "italic"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], style: ["normal", "italic"] });
const greatVibes = Great_Vibes({ variable: "--font-greatvibes", subsets: ["latin"], weight: "400" });
const dancing = Dancing_Script({ variable: "--font-dancing", subsets: ["latin"] });
// Más letras para el editor avanzado: sin precarga (preload: false), el navegador solo las baja cuando se usan
const cormorant = Cormorant_Garamond({ subsets: ["latin"], preload: false, variable: "--font-cormorant", weight: ["400", "700"], style: ["normal", "italic"] });
const garamond = EB_Garamond({ subsets: ["latin"], preload: false, variable: "--font-garamond", style: ["normal", "italic"] });
const baskerville = Libre_Baskerville({ subsets: ["latin"], preload: false, variable: "--font-baskerville", weight: ["400", "700"], style: ["normal", "italic"] });
const cinzel = Cinzel({ subsets: ["latin"], preload: false, variable: "--font-cinzel" });
const abril = Abril_Fatface({ subsets: ["latin"], preload: false, variable: "--font-abril", weight: "400" });
const dmSerif = DM_Serif_Display({ subsets: ["latin"], preload: false, variable: "--font-dmserif", weight: "400", style: ["normal", "italic"] });
const raleway = Raleway({ subsets: ["latin"], preload: false, variable: "--font-raleway", style: ["normal", "italic"] });
const oswald = Oswald({ subsets: ["latin"], preload: false, variable: "--font-oswald" });
const josefin = Josefin_Sans({ subsets: ["latin"], preload: false, variable: "--font-josefin", style: ["normal", "italic"] });
const poppins = Poppins({ subsets: ["latin"], preload: false, variable: "--font-poppins", weight: ["400", "700"], style: ["normal", "italic"] });
const bebas = Bebas_Neue({ subsets: ["latin"], preload: false, variable: "--font-bebas", weight: "400" });
const quicksand = Quicksand({ subsets: ["latin"], preload: false, variable: "--font-quicksand" });
const jost = Jost({ subsets: ["latin"], preload: false, variable: "--font-jost", style: ["normal", "italic"] });
const pacifico = Pacifico({ subsets: ["latin"], preload: false, variable: "--font-pacifico", weight: "400" });
const satisfy = Satisfy({ subsets: ["latin"], preload: false, variable: "--font-satisfy", weight: "400" });
const caveat = Caveat({ subsets: ["latin"], preload: false, variable: "--font-caveat" });
const amatic = Amatic_SC({ subsets: ["latin"], preload: false, variable: "--font-amatic", weight: ["400", "700"] });
const fonts = [plex, bodoni, titillium, playfair, lora, montserrat, greatVibes, dancing, cormorant, garamond, baskerville, cinzel, abril, dmSerif, raleway, oswald, josefin, poppins, bebas, quicksand, jost, pacifico, satisfy, caveat, amatic].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Menudo",
  description: "Crea e stampa il tuo menù",
  appleWebApp: { capable: true, title: "Menudo", statusBarStyle: "default" },
};

// viewport-fit=cover: necesario para env(safe-area-inset-*) en iPhone con notch/Dynamic Island
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="it"
      className={`${fonts} h-full antialiased`}
    >
      <head>
        {/* beforeinstallprompt llega una sola vez y puede hacerlo antes de que cargue el editor (va en un chunk aparte):
            se recoge aquí, lo primero, y el aviso de instalación lo lee de window.__installEvent (Home.tsx) */}
        <script
          dangerouslySetInnerHTML={{
            __html: 'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installEvent=e});',
          }}
        />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}
        <ConfirmHost />
      </body>
    </html>
  );
}
