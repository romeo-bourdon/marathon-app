import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Polices du design system v2.1 (DESIGN.md §4), dans le repo : le build n'a pas besoin de Google Fonts (D44).
// Barlow : texte courant (400 à 700).
const sans = localFont({
  variable: "--font-barlow",
  src: [
    { path: "./fonts/barlow-400.woff2", weight: "400" },
    { path: "./fonts/barlow-500.woff2", weight: "500" },
    { path: "./fonts/barlow-600.woff2", weight: "600" },
    { path: "./fonts/barlow-700.woff2", weight: "700" },
  ],
});

// Barlow Condensed : chiffres et titres (600, 700).
const display = localFont({
  variable: "--font-barlow-condensed",
  src: [
    { path: "./fonts/barlow-condensed-600.woff2", weight: "600" },
    { path: "./fonts/barlow-condensed-700.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  title: "Target 42",
  description: "Target 42 — pilotage de la préparation marathon (Annecy, avril 2027, objectif sub 3h30).",
  // Installation sur l'écran d'accueil de l'iPhone (D35) : plein écran, nom court.
  appleWebApp: { capable: true, title: "Target 42", statusBarStyle: "default" },
};

// Couleur de la barre du navigateur = fond de page (token bg), zoom laissé libre (accessibilité).
export const viewport: Viewport = {
  themeColor: "#FAF7F3",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Layout racine : uniquement <html> et <body>. Chaque écran pose sa navigation (AppNav).
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
