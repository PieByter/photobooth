import type { CSSProperties } from "react";

import { stickerUrl, themeCssVars, type Theme } from "@/lib/themes";
import { hashString, mulberry32 } from "@/lib/utils";

type ParticleStyle = CSSProperties & Record<`--${string}`, string>;

export function Ambient({
  theme,
  className = "",
}: {
  theme: Theme;
  className?: string;
}) {
  const random = mulberry32(hashString(`${theme.id}:ambient`));
  const particles = theme.particles.flatMap((spec) =>
    Array.from({ length: spec.count }, (_, index) => {
      const left = 2 + random() * 96;
      const size = spec.size[0] + random() * (spec.size[1] - spec.size[0]);
      const duration = 11 + random() * 17;
      const delay = -random() * duration;
      const drift = -50 + random() * 100;
      const spin = -70 + random() * 140;
      const opacity = spec.opacity * (0.65 + random() * 0.45);
      let top = 4 + random() * 88;

      if (spec.motion === "fall") top = -8 - random() * 18;
      if (spec.motion === "rise") top = 80 + random() * 20;
      if (spec.motion === "sway") top = -2 + random() * 22;

      const style: ParticleStyle = {
        left: `${left}%`,
        top: spec.motion === "rise" ? "auto" : `${top}%`,
        bottom: spec.motion === "rise" ? `${-10 - random() * 20}%` : "auto",
        width: `${size}px`,
        height: `${size}px`,
        "--dur": `${duration.toFixed(1)}s`,
        "--delay": `${delay.toFixed(1)}s`,
        "--drift": `${drift.toFixed(1)}px`,
        "--spin": `${spin.toFixed(0)}deg`,
        "--o": opacity.toFixed(2),
        "--r": `${(-20 + random() * 40).toFixed(1)}deg`,
      };

      return {
        key: `${spec.code}-${index}`,
        code: spec.code,
        motion: spec.motion,
        blur: spec.blur ?? false,
        style,
      };
    }),
  );

  return (
    <div
      className={`ambient ${className}`}
      style={themeCssVars(theme) as CSSProperties}
      aria-hidden="true"
    >
      <div className="ambient__base" />
      <div className="ambient__blob ambient__blob--1" />
      <div className="ambient__blob ambient__blob--2" />
      <div className="ambient__blob ambient__blob--3" />
      <div className="ambient__beam" />
      <div className="ambient__particles">
        {particles.map((particle) => (
          <img
            key={particle.key}
            className={`particle particle--${particle.motion}${particle.blur ? " particle--blur" : ""}`}
            style={particle.style}
            src={stickerUrl(particle.code)}
            alt=""
            draggable={false}
            loading="lazy"
          />
        ))}
      </div>
      <div className="ambient__grain" />
      <div className="ambient__vignette" />
    </div>
  );
}
