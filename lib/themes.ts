export const THEME_IDS = [
  "aurora",
  "halloween",
  "christmas",
  "imlek",
  "valentine",
  "birthday",
  "newyear",
  "lebaran",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const LAYOUT_IDS = [
  "strip",
  "strip3",
  "grid",
  "grid6",
  "single",
  "polaroid",
  "film",
] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

export const FILTER_IDS = ["clean", "glow", "warm", "film", "mono"] as const;
export type FilterId = (typeof FILTER_IDS)[number];

export type PatternId =
  | "sparkle"
  | "bats"
  | "plaid"
  | "clouds"
  | "hearts"
  | "confetti"
  | "fireworks";

export type MotionId = "fall" | "float" | "sway" | "rise" | "twinkle";

export type ParticleSpec = {
  code: string;
  count: number;
  motion: MotionId;
  size: [number, number];
  opacity: number;
  blur?: boolean;
};

export type Theme = {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  emoji: string;
  badge: string;
  greeting: string;
  farewell: string;
  defaultFilter: FilterId;
  pattern: PatternId;
  colors: {
    bg: [string, string, string];
    glow: [string, string, string];
    accent: string;
    accentInk: string;
    ink: string;
    muted: string;
    paper: [string, string];
    frameInk: string;
    frameMuted: string;
  };
  stickers: string[];
  particles: ParticleSpec[];
};

export const FILTERS: Record<
  FilterId,
  { name: string; css: string; canvas: string }
> = {
  clean: { name: "Natural", css: "none", canvas: "none" },
  glow: {
    name: "Glow",
    css: "brightness(1.06) saturate(1.18) contrast(1.02)",
    canvas: "brightness(1.06) saturate(1.18) contrast(1.02)",
  },
  warm: {
    name: "Golden",
    css: "sepia(0.18) saturate(1.16) brightness(1.05) contrast(1.02)",
    canvas: "sepia(0.18) saturate(1.16) brightness(1.05) contrast(1.02)",
  },
  film: {
    name: "Film",
    css: "contrast(1.08) saturate(0.84) sepia(0.08) brightness(0.98)",
    canvas: "contrast(1.08) saturate(0.84) sepia(0.08) brightness(0.98)",
  },
  mono: {
    name: "Mono",
    css: "grayscale(1) contrast(1.1) brightness(1.03)",
    canvas: "grayscale(1) contrast(1.1) brightness(1.03)",
  },
};

export const LAYOUTS: Record<
  LayoutId,
  { name: string; hint: string; shots: number; aspect: number }
> = {
  strip: { name: "Strip", hint: "4 pose klasik", shots: 4, aspect: 1080 / 3464 },
  strip3: { name: "Trio", hint: "3 pose vertikal", shots: 3, aspect: 1080 / 2552 },
  grid: { name: "Grid", hint: "4 pose grid", shots: 4, aspect: 1280 / 1468 },
  grid6: { name: "Grid 6", hint: "6 pose grid", shots: 6, aspect: 1280 / 2076 },
  single: { name: "Single", hint: "1 foto besar", shots: 1, aspect: 1440 / 1327 },
  polaroid: { name: "Polaroid", hint: "1 foto instan", shots: 1, aspect: 1200 / 1430 },
  film: { name: "Film", hint: "4 pose film strip", shots: 4, aspect: 1080 / 3088 },
};

export const THEMES: Theme[] = [
  {
    id: "aurora",
    name: "Aurora",
    subtitle: "Signature kirakii",
    description: "Kilau holografik yang lembut, cocok untuk semua momen.",
    emoji: "2728",
    badge: "Signature",
    greeting: "Stay sparkling",
    farewell: "Keep the sparkle",
    defaultFilter: "glow",
    pattern: "sparkle",
    colors: {
      bg: ["#050a17", "#0a1428", "#071019"],
      glow: ["#65e6ff", "#b49cff", "#ffb59d"],
      accent: "#b9f1ff",
      accentInk: "#041219",
      ink: "#f4f7ff",
      muted: "rgba(232,241,255,0.62)",
      paper: ["#0a1226", "#16264a"],
      frameInk: "#f6f9ff",
      frameMuted: "rgba(238,246,255,0.6)",
    },
    stickers: ["2728", "1fae7", "1faa9", "2b50", "1f4f8", "2764"],
    particles: [
      { code: "2728", count: 10, motion: "twinkle", size: [10, 22], opacity: 0.55 },
      { code: "1fae7", count: 5, motion: "float", size: [24, 58], opacity: 0.22, blur: true },
      { code: "1faa9", count: 1, motion: "float", size: [46, 46], opacity: 0.3 },
    ],
  },
  {
    id: "halloween",
    name: "Halloween",
    subtitle: "Spooky & sparkly",
    description: "Labu, kelelawar, dan kabut ungu untuk malam yang nakal.",
    emoji: "1f383",
    badge: "Halloween",
    greeting: "Spooky & sparkly",
    farewell: "Stay spooky",
    defaultFilter: "film",
    pattern: "bats",
    colors: {
      bg: ["#0b0612", "#1b0a22", "#08050c"],
      glow: ["#ff7a2f", "#8b5cf6", "#39d98a"],
      accent: "#ffa45c",
      accentInk: "#1d0a02",
      ink: "#f8f0ff",
      muted: "rgba(246,235,255,0.62)",
      paper: ["#150a1e", "#2b1130"],
      frameInk: "#fff5e9",
      frameMuted: "rgba(255,235,214,0.58)",
    },
    stickers: ["1f383", "1f987", "1f47b", "1f578", "1f36c", "2728"],
    particles: [
      { code: "1f987", count: 5, motion: "float", size: [26, 54], opacity: 0.5 },
      { code: "1f47b", count: 3, motion: "float", size: [26, 44], opacity: 0.35 },
      { code: "1f383", count: 2, motion: "sway", size: [34, 54], opacity: 0.4 },
      { code: "2728", count: 8, motion: "twinkle", size: [8, 16], opacity: 0.45 },
    ],
  },
  {
    id: "christmas",
    name: "Natal",
    subtitle: "Merry & bright",
    description: "Salju, pohon cemara, dan kehangatan merah-hijau.",
    emoji: "1f384",
    badge: "Natal",
    greeting: "Merry & bright",
    farewell: "Warmest wishes",
    defaultFilter: "warm",
    pattern: "plaid",
    colors: {
      bg: ["#04120e", "#0b2119", "#06140f"],
      glow: ["#ff5a70", "#5fe3a1", "#ffd166"],
      accent: "#ff8a9b",
      accentInk: "#2a050b",
      ink: "#f7fffb",
      muted: "rgba(235,255,246,0.62)",
      paper: ["#0b241a", "#14382a"],
      frameInk: "#fcfff9",
      frameMuted: "rgba(232,255,242,0.6)",
    },
    stickers: ["1f384", "2744", "1f381", "1f385", "1f514", "2728"],
    particles: [
      { code: "2744", count: 16, motion: "fall", size: [12, 30], opacity: 0.42, blur: true },
      { code: "2728", count: 8, motion: "twinkle", size: [8, 18], opacity: 0.45 },
      { code: "1f381", count: 2, motion: "sway", size: [28, 44], opacity: 0.3 },
    ],
  },
  {
    id: "imlek",
    name: "Imlek",
    subtitle: "Gong xi fa cai",
    description: "Merah laker, emas, dan lampion untuk rezeki yang berkilau.",
    emoji: "1f3ee",
    badge: "Imlek",
    greeting: "Gong xi fa cai",
    farewell: "Xin nian kuai le",
    defaultFilter: "warm",
    pattern: "clouds",
    colors: {
      bg: ["#170406", "#310a0e", "#100304"],
      glow: ["#ff3b3b", "#ffb347", "#3de0a2"],
      accent: "#ffd37a",
      accentInk: "#2a0a02",
      ink: "#fff8ec",
      muted: "rgba(255,244,224,0.64)",
      paper: ["#350a0d", "#5a1216"],
      frameInk: "#fff6e3",
      frameMuted: "rgba(255,239,206,0.62)",
    },
    stickers: ["1f3ee", "1f9e7", "1f409", "1f9e8", "1fa99", "2728"],
    particles: [
      { code: "1f3ee", count: 4, motion: "sway", size: [40, 72], opacity: 0.55 },
      { code: "1fa99", count: 6, motion: "fall", size: [14, 26], opacity: 0.4 },
      { code: "2728", count: 9, motion: "twinkle", size: [8, 18], opacity: 0.5 },
    ],
  },
  {
    id: "valentine",
    name: "Valentine",
    subtitle: "Sweet & loved",
    description: "Hati, blush, dan sentuhan manis untuk orang tersayang.",
    emoji: "2764",
    badge: "Valentine",
    greeting: "Be mine, always",
    farewell: "With love",
    defaultFilter: "glow",
    pattern: "hearts",
    colors: {
      bg: ["#18060e", "#2c0a1a", "#10040a"],
      glow: ["#ff5c8a", "#ffb3c7", "#c084fc"],
      accent: "#ffa3ba",
      accentInk: "#2b0612",
      ink: "#fff5f8",
      muted: "rgba(255,235,242,0.64)",
      paper: ["#360c1e", "#57132e"],
      frameInk: "#fff3f7",
      frameMuted: "rgba(255,230,240,0.62)",
    },
    stickers: ["2764", "1f496", "1f339", "1f9c1", "1f388", "2728"],
    particles: [
      { code: "2764", count: 10, motion: "fall", size: [14, 30], opacity: 0.35, blur: true },
      { code: "1f496", count: 5, motion: "float", size: [20, 40], opacity: 0.4 },
      { code: "2728", count: 7, motion: "twinkle", size: [8, 16], opacity: 0.4 },
    ],
  },
  {
    id: "birthday",
    name: "Ulang Tahun",
    subtitle: "Make a wish",
    description: "Balon, confetti, dan kue untuk satu tahun yang lebih berkilau.",
    emoji: "1f382",
    badge: "Ulang Tahun",
    greeting: "Make a wish",
    farewell: "Another year brighter",
    defaultFilter: "glow",
    pattern: "confetti",
    colors: {
      bg: ["#0a0e24", "#1a1540", "#080a1a"],
      glow: ["#ffd166", "#ff7ab6", "#70d6ff"],
      accent: "#ffe08a",
      accentInk: "#241703",
      ink: "#fffdf6",
      muted: "rgba(255,250,235,0.64)",
      paper: ["#121838", "#222a5c"],
      frameInk: "#fffdf5",
      frameMuted: "rgba(255,245,220,0.64)",
    },
    stickers: ["1f382", "1f388", "1f389", "1f9c1", "2b50", "2728"],
    particles: [
      { code: "1f388", count: 5, motion: "rise", size: [30, 60], opacity: 0.4 },
      { code: "1f38a", count: 4, motion: "fall", size: [20, 34], opacity: 0.35 },
      { code: "2728", count: 8, motion: "twinkle", size: [8, 18], opacity: 0.5 },
    ],
  },
  {
    id: "newyear",
    name: "Tahun Baru",
    subtitle: "A sparkling new year",
    description: "Kembang api, emas, dan kilau untuk lembaran baru.",
    emoji: "1f386",
    badge: "Tahun Baru",
    greeting: "A sparkling new year",
    farewell: "Cheers to new beginnings",
    defaultFilter: "film",
    pattern: "fireworks",
    colors: {
      bg: ["#06060a", "#14141d", "#040407"],
      glow: ["#ffd479", "#f1f4ff", "#9aa7ff"],
      accent: "#ffd479",
      accentInk: "#1b1403",
      ink: "#fbfbf7",
      muted: "rgba(250,250,242,0.62)",
      paper: ["#0c0c12", "#1b1b26"],
      frameInk: "#fdfbf2",
      frameMuted: "rgba(250,247,233,0.6)",
    },
    stickers: ["1f386", "1f37e", "1f942", "1f38a", "2b50", "2728"],
    particles: [
      { code: "1f386", count: 3, motion: "float", size: [30, 54], opacity: 0.4 },
      { code: "1f38a", count: 5, motion: "fall", size: [16, 30], opacity: 0.32 },
      { code: "2728", count: 12, motion: "twinkle", size: [8, 20], opacity: 0.55 },
      { code: "2b50", count: 3, motion: "twinkle", size: [12, 22], opacity: 0.35 },
    ],
  },
  {
    id: "lebaran",
    name: "Lebaran",
    subtitle: "Hangat & fitri",
    description: "Hijau zamrud, emas, dan cahaya bulan untuk hari yang fitri.",
    emoji: "1f54c",
    badge: "Lebaran",
    greeting: "Eid Mubarak",
    farewell: "Selamat hari raya",
    defaultFilter: "warm",
    pattern: "clouds",
    colors: {
      bg: ["#04110d", "#0a241b", "#020c08"],
      glow: ["#ffd479", "#5ce3a4", "#fff3d1"],
      accent: "#ffe0a3",
      accentInk: "#221604",
      ink: "#f8fff9",
      muted: "rgba(238,255,246,0.62)",
      paper: ["#07251a", "#0f3a2b"],
      frameInk: "#fff9e9",
      frameMuted: "rgba(244,255,238,0.62)",
    },
    stickers: ["1f54c", "1f319", "1f932", "2b50", "2728", "1f338"],
    particles: [
      { code: "1f54c", count: 1, motion: "float", size: [40, 40], opacity: 0.28 },
      { code: "1f319", count: 2, motion: "float", size: [26, 44], opacity: 0.35 },
      { code: "2728", count: 10, motion: "twinkle", size: [8, 18], opacity: 0.5 },
      { code: "2b50", count: 3, motion: "twinkle", size: [10, 18], opacity: 0.3 },
    ],
  },
];

export const DEFAULT_THEME: Theme = THEMES[0];
export const DEFAULT_LAYOUT: LayoutId = "strip";
export const DEFAULT_FILTER: FilterId = "glow";

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return !!value && (THEME_IDS as readonly string[]).includes(value);
}

export function isLayoutId(value: string | null | undefined): value is LayoutId {
  return !!value && (LAYOUT_IDS as readonly string[]).includes(value);
}

export function isFilterId(value: string | null | undefined): value is FilterId {
  return !!value && (FILTER_IDS as readonly string[]).includes(value);
}

export function themeById(value: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === value) ?? DEFAULT_THEME;
}

export function stickerUrl(code: string): string {
  return `/stickers/${code}.svg`;
}

export function themeCssVars(theme: Theme): Record<string, string> {
  return {
    "--t-bg1": theme.colors.bg[0],
    "--t-bg2": theme.colors.bg[1],
    "--t-bg3": theme.colors.bg[2],
    "--t-glow1": theme.colors.glow[0],
    "--t-glow2": theme.colors.glow[1],
    "--t-glow3": theme.colors.glow[2],
    "--t-accent": theme.colors.accent,
    "--t-accent-ink": theme.colors.accentInk,
    "--t-ink": theme.colors.ink,
    "--t-muted": theme.colors.muted,
    "--t-paper1": theme.colors.paper[0],
    "--t-paper2": theme.colors.paper[1],
    "--t-frame-ink": theme.colors.frameInk,
    "--t-frame-muted": theme.colors.frameMuted,
  };
}
