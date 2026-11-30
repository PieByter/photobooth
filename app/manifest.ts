import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KiraKira Photobooth",
    short_name: "kirakii",
    description:
      "Photobooth dengan tema musiman, langsung di browser. Pilih tema, berpose, unduh photostrip.",
    start_url: "/",
    display: "standalone",
    background_color: "#050a17",
    theme_color: "#050a17",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
