/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{astro,svelte,ts,html}",
  ],
  theme: {
    extend: {
      colors: {
        orange: "#FFC979",
        lightbrown: "#D68F54",
        brown: "#853605",
        // Tablón de anuncios
        ink: "#3B1A05",
        bark: "#4A2006",
        plank: "#5B2B0A",
        sign: "#B8692E",
        parch: "#FFE9BF",
        paper: "#FFF8E1",
        paper2: "#FFFDF4",
        cork: "#C98A4B",
        tan: "#EAD6AD",
        rust: "#7A2E05",
        muted: "#6B4424",
        heart: "#D8304A",
        heartoff: "#E2C08F",
        walnut: "#D9A441",
        leaf: "#2F7D3A",
        leaflight: "#E3F2D3",
        // Perfección (Sr. Qi)
        qi: {
          DEFAULT: "#1B1036", frame: "#3A1F6B", deep: "#0E0820", night: "#120A26", panel: "#241640",
          line: "#4B2D86", violet: "#9B5CFF", cyan: "#6FE3FF", gold: "#FFD34D", text: "#ECE6FF", muted: "#B9A8E6",
        },
        // Caverna Calavera
        cave: {
          DEFAULT: "#2A1410", frame: "#5A2A14", deep: "#1C0D09", black: "#120806", shaft: "#3A1C12",
          rock: "#8C3A1E", sand: "#E8C27A", iridium: "#A56BD8", text: "#F6E6C8", muted: "#D9BF94",
        },
      },
      fontFamily: {
        pixel: ['"Pixelify Sans"', 'sans-serif'],
        label: ['Silkscreen', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
