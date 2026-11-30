import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles, Users } from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { HostStudio } from "@/components/host/HostStudio";
import { Logo } from "@/components/Logo";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { themeById, themeCssVars } from "@/lib/themes";

export const metadata: Metadata = {
  title: "Buat acara",
  description:
    "Buat photobooth bertema untuk acaramu. Pilih tema, kunci layout, dan bagikan QR ke tamu.",
};

const theme = themeById("aurora");

export default function HostPage() {
  const configured = isSupabaseConfigured();
  const devPasscodeHint =
    process.env.NODE_ENV !== "production" &&
    (process.env.HOST_PASSCODE ?? "kirakii") === "kirakii";

  return (
    <main
      className="page-shell"
      style={themeCssVars(theme) as CSSProperties}
    >
      <Ambient theme={theme} />
      <div className="page-content">
        <header className="page-top">
          <div className="page-top__bar glass glass--nav">
            <div className="page-top__left">
              <Link href="/" className="icon-btn" aria-label="Kembali ke beranda">
                <ArrowLeft />
              </Link>
              <Link href="/">
                <Logo />
              </Link>
            </div>
            <Link href="/booth" className="btn btn--ghost btn--sm">
              <Sparkles />
              Mulai foto
            </Link>
          </div>
        </header>

        <div className="host-main">
          <div className="host-head">
            <span className="eyebrow">
              <Users />
              Host studio
            </span>
            <h1 className="host-head__title">
              Bikin acara yang <em>berkilau.</em>
            </h1>
            <p className="host-head__copy">
              Pilih suasana, atur kontrol tamu, lalu bagikan satu link. Semua
              photostrip dari tamu akan berkumpul di galeri acara.
            </p>
          </div>

          <HostStudio
            configured={configured}
            devPasscodeHint={devPasscodeHint}
          />
        </div>
      </div>
    </main>
  );
}
