import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, Home, Sparkles } from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { Logo, SparkleMark } from "@/components/Logo";
import { themeById, themeCssVars } from "@/lib/themes";

const theme = themeById("aurora");

export default function NotFound() {
  return (
    <main
      className="site-shell"
      style={themeCssVars(theme) as CSSProperties}
    >
      <Ambient theme={theme} />
      <div className="site-content">
        <div className="notfound">
          <SparkleMark className="notfound__mark" />
          <span className="eyebrow">
            <Sparkles />
            404 · Kilau tak ditemukan
          </span>
          <h1 className="notfound__title" style={{ marginTop: 22 }}>
            Halaman ini menghilang.
          </h1>
          <p className="notfound__copy">
            Mungkin link acaranya salah atau sudah kedaluwarsa. Kembali ke
            studio dan mulai dari momen baru.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            <Link href="/booth" className="btn btn--primary">
              <Sparkles />
              Mulai photobooth
            </Link>
            <Link href="/" className="btn btn--ghost">
              <Home />
              Beranda
            </Link>
          </div>
          <div style={{ marginTop: 40 }}>
            <Logo />
          </div>
          <Link
            href="/"
            className="upload-link"
            style={{ marginTop: 16 }}
          >
            <ArrowLeft />
            Kembali
          </Link>
        </div>
      </div>
    </main>
  );
}
