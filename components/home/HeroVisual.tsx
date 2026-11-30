"use client";

import { useRef } from "react";
import { Camera, Check, Sparkles } from "lucide-react";

import { SparkleMark } from "@/components/Logo";

export function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const node = ref.current;
    if (!node) return;
    const bounds = node.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    node.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
    node.style.setProperty("--rx", `${(-y * 5).toFixed(2)}deg`);
  }

  function handlePointerLeave() {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty("--ry", "0deg");
    node.style.setProperty("--rx", "0deg");
  }

  return (
    <div
      ref={ref}
      className="hero-visual"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <div className="hero-visual__halo" />
      <div className="hero-visual__orbit hero-visual__orbit--1" />
      <div className="hero-visual__orbit hero-visual__orbit--2" />

      <div className="hero-strip-wrap">
        <div className="hero-strip">
          <div className="hero-strip__head">
            <span>KiraKira Photobooth</span>
            <SparkleMark />
          </div>
          <div className="hero-strip__shots">
            {[1, 2, 3].map((index) => (
              <div className="hero-strip__shot" key={index}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/demo/demo-${index}.jpg`} alt="" />
              </div>
            ))}
          </div>
          <div className="hero-strip__foot">
            <span className="hero-strip__greeting">Stay sparkling</span>
            <span className="hero-strip__date">30 · 11 · 2026</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero-strip__sticker hero-strip__sticker--a"
            src="/stickers/2728.svg"
            alt=""
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero-strip__sticker hero-strip__sticker--b"
            src="/stickers/1fae7.svg"
            alt=""
          />
        </div>
      </div>

      <div className="hero-chip hero-chip--live">
        <span className="hero-chip__icon">
          <Camera />
        </span>
        <span className="hero-chip__label">
          <small>Live preview</small>
          Kamera siap
        </span>
        <span className="live-dot" />
      </div>

      <div className="hero-chip hero-chip--theme">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/1f383.svg" alt="" />
        <span className="hero-chip__label">
          <small>8 tema</small>
          Siap berganti
        </span>
      </div>

      <div className="hero-chip hero-chip--saved">
        <span className="hero-chip__icon">
          <Check />
        </span>
        <span className="hero-chip__label">
          <small>Galeri acara</small>
          Foto tersimpan
        </span>
        <Sparkles className="hero-chip__spark" />
      </div>
    </div>
  );
}
