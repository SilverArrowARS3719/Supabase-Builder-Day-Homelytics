import type { MetadataRoute } from "next";

/** Installable app manifest: "Add to Home Screen" opens Homelytics full-screen like a native app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Homelytics",
    short_name: "Homelytics",
    description: "Share the work fairly. Celebrate the effort. Chores, points and rewards for the whole family.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b1325",
    theme_color: "#0b1325",
    categories: ["lifestyle", "productivity", "kids"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
