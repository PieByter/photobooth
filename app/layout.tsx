import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter } from "next/font/google";

import { OfflineUploadQueue } from "@/components/pwa/OfflineUploadQueue";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "KiraKira Photobooth",
  title: {
    default: "KiraKira Photobooth — Momen biasa, kilau luar biasa",
    template: "%s · KiraKira Photobooth",
  },
  description:
    "Photobooth langsung di browser dengan tema Halloween, Natal, Imlek, Valentine, ulang tahun, dan banyak lagi. Pilih tema, berpose, unduh photostrip.",
  keywords: [
    "photobooth online",
    "photobooth browser",
    "photo strip",
    "tema photobooth",
    "photobooth acara",
    "kirakii",
  ],
  openGraph: {
    title: "KiraKira Photobooth",
    description:
      "Photobooth dengan tema musiman, langsung di browser. Satu link untuk semua tamu acara.",
    type: "website",
    locale: "id_ID",
    siteName: "KiraKira Photobooth",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "KiraKira Photobooth",
    description:
      "Photobooth dengan tema musiman, langsung di browser. Pilih tema, berpose, unduh.",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "KiraKira",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050a17",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} ${instrument.variable}`}>
      <body>
        {children}
        <OfflineUploadQueue />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
