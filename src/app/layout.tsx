import type { Metadata, Viewport } from "next";
import { Inter, Nunito } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/app/providers";
import { PwaSetup } from "@/components/app/PwaSetup";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["600", "700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Homelytics", template: "%s · Homelytics" },
  description: "Share the work fairly. Celebrate the effort. Chores, points and rewards for the whole family.",
  applicationName: "Homelytics",
  appleWebApp: { capable: true, title: "Homelytics", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  other: { "apple-mobile-web-app-capable": "yes", "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: "#0b1325",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // draw under the notch / Dynamic Island; safe areas handled in CSS
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${nunito.variable} ${inter.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-control focus:bg-gold-500 focus:text-indigo-900 focus:px-4 focus:py-2 focus:font-semibold">
          Skip to content
        </a>
        <div aria-hidden className="status-bar-scrim" />
        <AppProviders>{children}</AppProviders>
        <PwaSetup />
      </body>
    </html>
  );
}
