/**
 * Clé de comparaison d’une référence constructeur : casse, espaces et ponctuation parasites ignorés.
 * Trois signes gardent un sens et sont conservés :
 * - le point entre deux chiffres (« CAB-1.5 » n’est pas « CAB-15 ») ;
 * - le plus (« A9+ » n’est pas « A9 ») ;
 * - le suffixe régional HP (« B4LL2EA#ABF », clavier français, n’est pas « B4LL2EA#ABU »).
 */
export function normalizeReference(value: string): string {
  const key = value.normalize("NFKC").toUpperCase()
    .replace(/(\d)\.(?=\d)/g, "$1\u0001").replace(/[^A-Z0-9#+\u0001]/g, "").replaceAll("\u0001", ".")
    .replace(/#(?![A-Z0-9]{2,3}$)/g, "")
  // Excel retire les zéros de tête d’un code-barres enregistré comme un nombre.
  return /^\d{8,}$/.test(key) ? key.replace(/^0+/, "") : key
}

/** « B4LL2EA#ABF » et « B4LL2EA » : sans doute le même produit, mais seul le propriétaire peut le confirmer. */
export function differsByRegion(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  // Le # désigne toujours un pays ; deux ou trois lettres accolées ne sont un indice que sur une référence assez longue.
  return short.length >= (long.includes("#") ? 4 : 6) && !short.includes("#") && long.startsWith(short) && /^(#[A-Z0-9]{2,3}|[A-Z]{2,3})$/.test(long.slice(short.length))
}

/** Texte d’une cellule sur une ligne, sans caractère de contrôle ni signe invisible. */
export const cleanText = (value: string, max: number) =>
  value.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, " ").replace(/\p{Cf}/gu, "").trim().slice(0, max)
