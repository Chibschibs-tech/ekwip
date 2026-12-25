import type { Config } from "tailwindcss"

const config = {
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Palette de la vitrine (public/vitrine/site.css)
        ink: "#0b2035",
        navy: "#13385c",
        blue: "#235c92",
        steel: "#476077",
        line: "#d6e1ec",
        mist: "#f2f7fb",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Arial", "sans-serif"],
        display: ["var(--font-manrope)", "Arial", "sans-serif"],
      },
    },
  },
} satisfies Config

export default config
