import next from "eslint-config-next/core-web-vitals"
import typescript from "eslint-config-next/typescript"

const config = [
  ...next,
  ...typescript,
  {
    rules: {
      // Le SQL et le JSON stocké en base sont convertis champ par champ au moment de la lecture.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
      // Les textes français contiennent des apostrophes.
      "react/no-unescaped-entities": "off",
    },
  },
  { ignores: [".next/**", "node_modules/**", "public/**", "next-env.d.ts", "scripts/monitor-vercel.js"] },
]

export default config
