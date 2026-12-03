import type { MetadataRoute } from "next";

// Manifeste PWA (D35) : l'app s'installe sur l'écran d'accueil du téléphone et s'ouvre en plein écran.
// Couleurs = tokens DESIGN.md §4 (bg, accent). Icônes générées dans public/icons/.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Target 42",
    short_name: "Target 42",
    description: "Pilotage de la préparation marathon : objectif sub 3h30.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF7F3",
    theme_color: "#FAF7F3",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
