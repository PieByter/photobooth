import {
  FILTERS,
  LAYOUTS,
  stickerUrl,
  type FilterId,
  type LayoutId,
  type Theme,
} from "./themes";
import { formatShortDateId, hashString, mulberry32 } from "./utils";

export type RenderStripOptions = {
  shots: string[];
  theme: Theme;
  layout: LayoutId;
  filter: FilterId;
  eventName?: string | null;
  date?: Date;
};

export type RenderStripResult = {
  blob: Blob;
  width: number;
  height: number;
};

type Slot = { x: number; y: number; w: number; h: number };

type Geometry = {
  width: number;
  height: number;
  pad: number;
  header: number;
  footer: number;
  gap: number;
  slots: Slot[];
};

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Gagal memuat gambar: ${src}`));
    image.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function fontFamily(variable: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(variable)
    .trim();
  return value || fallback;
}

function geometryFor(layout: LayoutId): Geometry {
  if (layout === "grid") {
    const width = 1280;
    const pad = 76;
    const gap = 24;
    const header = 152;
    const footer = 188;
    const size = (width - pad * 2 - gap) / 2;
    const slots: Slot[] = [];
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        slots.push({
          x: pad + col * (size + gap),
          y: header + row * (size + gap),
          w: size,
          h: size,
        });
      }
    }
    return {
      width,
      height: header + size * 2 + gap + footer,
      pad,
      header,
      footer,
      gap,
      slots,
    };
  }

  if (layout === "grid6") {
    const width = 1280;
    const pad = 76;
    const gap = 24;
    const header = 152;
    const footer = 220;
    const size = (width - pad * 2 - gap) / 2;
    const slots: Slot[] = [];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        slots.push({
          x: pad + col * (size + gap),
          y: header + row * (size + gap),
          w: size,
          h: size,
        });
      }
    }
    return {
      width,
      height: header + size * 3 + gap * 2 + footer,
      pad,
      header,
      footer,
      gap,
      slots,
    };
  }

  if (layout === "single") {
    const width = 1440;
    const pad = 90;
    const header = 168;
    const footer = 214;
    const photoWidth = width - pad * 2;
    const photoHeight = Math.round(photoWidth * 0.75);
    return {
      width,
      height: header + photoHeight + footer,
      pad,
      header,
      footer,
      gap: 0,
      slots: [{ x: pad, y: header, w: photoWidth, h: photoHeight }],
    };
  }

  if (layout === "polaroid") {
    const width = 1200;
    const pad = 90;
    const header = 150;
    const footer = 260;
    const photoSize = width - pad * 2;
    return {
      width,
      height: header + photoSize + footer,
      pad,
      header,
      footer,
      gap: 0,
      slots: [{ x: pad, y: header, w: photoSize, h: photoSize }],
    };
  }

  if (layout === "film") {
    const width = 1080;
    const pad = 96;
    const gap = 18;
    const header = 150;
    const footer = 220;
    const photoWidth = width - pad * 2;
    const photoHeight = Math.round(photoWidth * 0.75);
    const slots: Slot[] = Array.from({ length: 4 }, (_, index) => ({
      x: pad,
      y: header + index * (photoHeight + gap),
      w: photoWidth,
      h: photoHeight,
    }));
    return {
      width,
      height: header + photoHeight * 4 + gap * 3 + footer,
      pad,
      header,
      footer,
      gap,
      slots,
    };
  }

  if (layout === "strip3") {
    const width = 1080;
    const pad = 64;
    const gap = 30;
    const header = 154;
    const footer = 196;
    const photoWidth = width - pad * 2;
    const photoHeight = Math.round(photoWidth * 0.75);
    const slots: Slot[] = Array.from({ length: 3 }, (_, index) => ({
      x: pad,
      y: header + index * (photoHeight + gap),
      w: photoWidth,
      h: photoHeight,
    }));
    return {
      width,
      height: header + photoHeight * 3 + gap * 2 + footer,
      pad,
      header,
      footer,
      gap,
      slots,
    };
  }

  const width = 1080;
  const pad = 64;
  const gap = 30;
  const header = 154;
  const footer = 196;
  const photoWidth = width - pad * 2;
  const photoHeight = Math.round(photoWidth * 0.75);
  const slots: Slot[] = Array.from({ length: 4 }, (_, index) => ({
    x: pad,
    y: header + index * (photoHeight + gap),
    w: photoWidth,
    h: photoHeight,
  }));
  return {
    width,
    height: header + photoHeight * 4 + gap * 3 + footer,
    pad,
    header,
    footer,
    gap,
    slots,
  };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.width - sourceWidth) / 2;
  const sourceY = (image.height - sourceHeight) / 2;
  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    width,
    height,
  );
}

function drawSticker(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  rotation: number,
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
) {
  const characters = [...text];
  const widths = characters.map((character) => ctx.measureText(character).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) +
    spacing * Math.max(0, characters.length - 1);
  let cursor = x - total / 2;
  characters.forEach((character, index) => {
    ctx.fillText(character, cursor + widths[index] / 2, y);
    cursor += widths[index] + spacing;
  });
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxSize: number,
  minSize: number,
): number {
  let size = maxSize;
  while (size > minSize) {
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

function fourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
) {
  const waist = radius * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + waist, y - waist, x + radius, y);
  ctx.quadraticCurveTo(x + waist, y + waist, x, y + radius);
  ctx.quadraticCurveTo(x - waist, y + waist, x - radius, y);
  ctx.quadraticCurveTo(x - waist, y - waist, x, y - radius);
  ctx.closePath();
}

function drawHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(
    x - size,
    y - size * 0.35,
    x - size * 0.5,
    y - size,
    x,
    y - size * 0.45,
  );
  ctx.bezierCurveTo(
    x + size * 0.5,
    y - size,
    x + size,
    y - size * 0.35,
    x,
    y + size * 0.3,
  );
  ctx.closePath();
}

function drawCloudLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  scale: number,
) {
  const bump = 26 * scale;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let cursor = x; cursor < x + width; cursor += bump * 2) {
    ctx.arc(cursor + bump, y, bump, Math.PI, 0, true);
    ctx.arc(cursor + bump * 3, y + bump * 0.6, bump * 0.7, Math.PI, 0, true);
  }
  ctx.stroke();
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  geometry: Geometry,
) {
  const { width, height } = geometry;
  const random = mulberry32(hashString(`${theme.id}:pattern`));
  const accent = theme.colors.accent;
  const ink = theme.colors.frameInk;
  const glow1 = theme.colors.glow[0];
  const glow2 = theme.colors.glow[1];

  ctx.save();

  if (theme.pattern === "sparkle") {
    ctx.fillStyle = ink;
    for (let index = 0; index < 36; index += 1) {
      const x = random() * width;
      const y = random() * height;
      const radius = 1.5 + random() * 2.6;
      ctx.globalAlpha = 0.05 + random() * 0.13;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let index = 0; index < 16; index += 1) {
      ctx.globalAlpha = 0.08 + random() * 0.16;
      ctx.fillStyle = index % 3 === 0 ? accent : ink;
      fourPointStar(
        ctx,
        random() * width,
        random() * height,
        6 + random() * 12,
      );
      ctx.fill();
    }
  }

  if (theme.pattern === "bats") {
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = ink;
    for (let index = 0; index < 9; index += 1) {
      const x = random() * width;
      const y = random() * height;
      const size = 18 + random() * 30;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.3 + random() * 0.6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-size * 0.4, -size * 0.55, -size, -size * 0.25, -size, size * 0.15);
      ctx.bezierCurveTo(-size * 0.65, size * 0.05, -size * 0.35, size * 0.3, 0, size * 0.12);
      ctx.bezierCurveTo(size * 0.35, size * 0.3, size * 0.65, size * 0.05, size, size * 0.15);
      ctx.bezierCurveTo(size, -size * 0.25, size * 0.4, -size * 0.55, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = accent;
    for (let index = 0; index < 18; index += 1) {
      fourPointStar(
        ctx,
        random() * width,
        random() * height,
        5 + random() * 9,
      );
      ctx.fill();
    }
  }

  if (theme.pattern === "plaid") {
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 52) {
      ctx.strokeStyle = glow2;
      ctx.globalAlpha = 0.05;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 52) {
      ctx.strokeStyle = glow1;
      ctx.globalAlpha = 0.045;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.lineWidth = 12;
    for (let x = 26; x < width; x += 208) {
      ctx.strokeStyle = glow1;
      ctx.globalAlpha = 0.035;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 26; y < height; y += 208) {
      ctx.strokeStyle = glow2;
      ctx.globalAlpha = 0.035;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = ink;
    for (let index = 0; index < 26; index += 1) {
      ctx.beginPath();
      ctx.arc(random() * width, random() * height, 1 + random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (theme.pattern === "clouds") {
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.16;
    drawCloudLine(ctx, -20, 56, width + 40, 0.8);
    drawCloudLine(ctx, -20, height - 56, width + 40, 0.8);
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.1;
    drawCloudLine(ctx, 80, height * 0.42, width * 0.55, 0.55);
    for (let index = 0; index < 22; index += 1) {
      const x = random() * width;
      const y = random() * height;
      ctx.globalAlpha = 0.08 + random() * 0.1;
      ctx.beginPath();
      ctx.arc(x, y, 2 + random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (theme.pattern === "hearts") {
    ctx.fillStyle = glow1;
    for (let index = 0; index < 26; index += 1) {
      ctx.globalAlpha = 0.06 + random() * 0.08;
      drawHeart(ctx, random() * width, random() * height, 8 + random() * 16);
      ctx.fill();
    }
    ctx.fillStyle = ink;
    for (let index = 0; index < 24; index += 1) {
      ctx.globalAlpha = 0.05 + random() * 0.1;
      ctx.beginPath();
      ctx.arc(random() * width, random() * height, 1.5 + random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (theme.pattern === "confetti") {
    const colors = [accent, glow1, glow2, ink];
    for (let index = 0; index < 64; index += 1) {
      ctx.save();
      ctx.translate(random() * width, random() * height);
      ctx.rotate(random() * Math.PI);
      ctx.globalAlpha = 0.14 + random() * 0.3;
      ctx.fillStyle = colors[index % colors.length];
      const w = 4 + random() * 10;
      const h = 2 + random() * 3;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = ink;
    for (let index = 0; index < 20; index += 1) {
      fourPointStar(ctx, random() * width, random() * height, 4 + random() * 8);
      ctx.globalAlpha = 0.12 + random() * 0.18;
      ctx.fill();
    }
  }

  if (theme.pattern === "fireworks") {
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    for (let burst = 0; burst < 6; burst += 1) {
      const cx = 90 + random() * (width - 180);
      const cy = 80 + random() * (height - 160);
      const radius = 22 + random() * 40;
      ctx.globalAlpha = 0.1 + random() * 0.08;
      ctx.lineWidth = 1.5;
      for (let ray = 0; ray < 14; ray += 1) {
        const angle = (ray / 14) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * radius * 0.25, cy + Math.sin(angle) * radius * 0.25);
        ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
        ctx.stroke();
      }
      for (let dot = 0; dot < 8; dot += 1) {
        const angle = random() * Math.PI * 2;
        const distance = radius * (0.6 + random() * 0.8);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = ink;
    for (let index = 0; index < 26; index += 1) {
      ctx.beginPath();
      ctx.arc(random() * width, random() * height, 1 + random() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

let grainCanvas: HTMLCanvasElement | null = null;

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  if (!grainCanvas) {
    const canvas = document.createElement("canvas");
    canvas.width = 140;
    canvas.height = 140;
    const grainContext = canvas.getContext("2d");
    if (!grainContext) return null;
    const data = grainContext.createImageData(140, 140);
    for (let index = 0; index < data.data.length; index += 4) {
      const value = Math.floor(Math.random() * 255);
      data.data[index] = value;
      data.data[index + 1] = value;
      data.data[index + 2] = value;
      data.data[index + 3] = 255;
    }
    grainContext.putImageData(data, 0, 0);
    grainCanvas = canvas;
  }
  return ctx.createPattern(grainCanvas, "repeat");
}

export async function renderStrip({
  shots,
  theme,
  layout,
  filter,
  eventName,
  date = new Date(),
}: RenderStripOptions): Promise<RenderStripResult> {
  if (typeof document === "undefined") {
    throw new Error("renderStrip hanya bisa dijalankan di browser.");
  }
  if (shots.length === 0) throw new Error("Tidak ada foto untuk diproses.");

  await document.fonts.ready.catch(() => undefined);
  const serif = fontFamily("--font-instrument", "'Instrument Serif', Georgia, serif");
  const sans = fontFamily("--font-inter", "'Inter', system-ui, sans-serif");
  await Promise.all([
    document.fonts.load(`400 64px ${serif}`).catch(() => undefined),
    document.fonts.load(`italic 400 64px ${serif}`).catch(() => undefined),
    document.fonts.load(`600 32px ${sans}`).catch(() => undefined),
  ]);

  const geometry = geometryFor(layout);
  const { width, height, pad, header, footer } = geometry;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung di browser ini.");
  ctx.imageSmoothingQuality = "high";

  const background = ctx.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, theme.colors.paper[0]);
  background.addColorStop(0.55, theme.colors.paper[1]);
  background.addColorStop(1, theme.colors.paper[0]);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const glowPositions: Array<[number, number, number, string]> = [
    [0.08, 0.08, 0.62, theme.colors.glow[0]],
    [0.92, 0.28, 0.5, theme.colors.glow[1]],
    [0.2, 0.9, 0.55, theme.colors.glow[2]],
  ];
  glowPositions.forEach(([px, py, size, color], index) => {
    const radius = width * size;
    const gradient = ctx.createRadialGradient(
      width * px,
      height * py,
      0,
      width * px,
      height * py,
      radius,
    );
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = index === 1 ? 0.2 : 0.14;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  });
  ctx.restore();

  drawPattern(ctx, theme, geometry);

  const grain = getGrainPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (layout === "film") {
    ctx.save();
    ctx.fillStyle = theme.colors.frameInk;
    ctx.globalAlpha = 0.14;
    const holeWidth = 36;
    const holeHeight = 26;
    const holeStep = 62;
    for (let y = 22; y + holeHeight < height - 12; y += holeStep) {
      roundRectPath(ctx, 22, y, holeWidth, holeHeight, 7);
      ctx.fill();
      roundRectPath(ctx, width - 22 - holeWidth, y, holeWidth, holeHeight, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  const stickerCodes = theme.stickers.slice(0, 3);
  const stickerImages = await Promise.all(
    stickerCodes.map((code) => loadImage(stickerUrl(code)).catch(() => null)),
  );
  const emojiImage = await loadImage(stickerUrl(theme.emoji)).catch(() => null);

  // Header
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = theme.colors.frameMuted;
  ctx.font = `600 21px ${sans}`;
  drawSpacedText(ctx, "KIRAKIRA PHOTOBOOTH", width / 2, 58, 5);
  ctx.restore();

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = theme.colors.frameInk;
  const greeting = theme.greeting;
  ctx.font = `italic 400 80px ${serif}`;
  const greetingSize = fitFontSize(ctx, greeting, width - pad * 2 - 230, 80, 44);
  ctx.font = `italic 400 ${greetingSize}px ${serif}`;
  ctx.fillText(greeting, width / 2, header - 34);
  ctx.restore();

  const heroSticker = stickerImages[0];
  const secondSticker = stickerImages[1];
  if (heroSticker) {
    drawSticker(ctx, heroSticker, pad + 20, header - 58, 64, -0.16, 0.95);
  }
  if (secondSticker) {
    drawSticker(ctx, secondSticker, width - pad - 18, header - 60, 48, 0.22, 0.85);
  }

  // Photos
  const shotImages = await Promise.all(shots.map((src) => loadImage(src)));
  const filterValue = FILTERS[filter]?.canvas ?? "none";
  const radius =
    layout === "polaroid"
      ? 10
      : layout === "grid" || layout === "grid6" || layout === "film"
        ? 22
        : 26;

  geometry.slots.forEach((slot, index) => {
    ctx.save();
    roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
    ctx.clip();
    ctx.fillStyle = theme.colors.paper[0];
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.filter = filterValue;
    drawCover(ctx, shotImages[index % shotImages.length], slot.w, slot.h);
    ctx.restore();
    const sheen = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w, slot.y + slot.h);
    sheen.addColorStop(0, "rgba(255,255,255,0.12)");
    sheen.addColorStop(0.35, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = sheen;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.restore();

    ctx.save();
    roundRectPath(ctx, slot.x + 1.5, slot.y + 1.5, slot.w - 3, slot.h - 3, radius - 1.5);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  });

  // Footer
  const footerTop = height - footer;
  ctx.save();
  const divider = ctx.createLinearGradient(pad, 0, width - pad, 0);
  divider.addColorStop(0, "rgba(255,255,255,0)");
  divider.addColorStop(0.2, theme.colors.frameMuted);
  divider.addColorStop(0.8, theme.colors.frameMuted);
  divider.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footerTop + 46);
  ctx.lineTo(width - pad, footerTop + 46);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = theme.colors.frameInk;
  ctx.font = `600 32px ${sans}`;
  const label = eventName?.trim() || "KiraKira Photobooth";
  const labelSize = fitFontSize(ctx, label, width - pad * 2 - 220, 32, 22);
  ctx.font = `600 ${labelSize}px ${sans}`;
  ctx.fillText(label, pad, footerTop + 108);

  ctx.fillStyle = theme.colors.frameMuted;
  ctx.font = `400 23px ${sans}`;
  const dateLabel = formatShortDateId(date);
  const meta = `${theme.badge.toUpperCase()}  ·  ${dateLabel}`;
  ctx.fillText(meta, pad, footerTop + 146);

  ctx.textAlign = "right";
  ctx.fillStyle = theme.colors.frameInk;
  ctx.font = `italic 400 36px ${serif}`;
  ctx.fillText("kirakii", width - pad, footerTop + 110);
  ctx.restore();

  if (emojiImage) {
    drawSticker(ctx, emojiImage, pad + 10, footerTop + 178, 26, -0.1, 0.9);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (value) resolve(value);
        else reject(new Error("Gagal membuat file foto."));
      },
      "image/jpeg",
      0.92,
    );
  });

  return { blob, width, height };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

export function stripFilename(theme: Theme, layout: LayoutId, date = new Date()) {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(
    date.getDate(),
  ).padStart(2, "0")}`;
  return `kirakii-${theme.id}-${layout}-${stamp}.jpg`;
}
