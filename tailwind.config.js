/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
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
      },
      fontFamily: {
        pixel: ['"Pixelify Sans"', 'sans-serif'],
        label: ['Silkscreen', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
