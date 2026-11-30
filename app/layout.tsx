import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter } from "next/font/google";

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
    icon: "/icon.svg",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050a17",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} ${instrument.variable}`}>
      <body>{children}</body>
    </html>
  );
}
