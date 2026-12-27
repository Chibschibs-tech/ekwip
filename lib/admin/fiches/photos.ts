import "server-only"
import sharp from "sharp"

/** Au plus quatre photos par produit : 1000 px pour la fiche, 480 px pour les listes, en WebP sur fond blanc. */
export const MAX_PHOTOS = 4
const LARGE = { side: 1000, bytes: 120_000 }
const SMALL = { side: 480, bytes: 30_000 }
const MIN_SIDE = 200

export type Photo = { data: Buffer; small: Buffer; width: number; height: number }

async function encode(source: Buffer, { side, bytes }: typeof LARGE) {
  let last: { data: Buffer; info: { width: number; height: number } } | undefined
  for (const quality of [80, 68, 55, 40]) {
    last = await sharp(source, { limitInputPixels: 100_000_000 }).rotate().flatten({ background: "#ffffff" })
      .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
      .webp({ quality }).toBuffer({ resolveWithObject: true })
    if (last.data.length <= bytes) break
  }
  return last!
}

/** Le contenu du fichier est contrôlé, pas seulement son type annoncé. Renvoie null si l’image ne convient pas. */
export async function preparePhoto(source: Buffer): Promise<Photo | null> {
  try {
    const { format, width = 0, height = 0 } = await sharp(source, { limitInputPixels: 100_000_000 }).metadata()
    if (!["jpeg", "png", "webp"].includes(format ?? "") || Math.max(width, height) < MIN_SIDE) return null
    const large = await encode(source, LARGE)
    const small = await encode(large.data, SMALL)
    return { data: large.data, small: small.data, width: large.info.width, height: large.info.height }
  } catch { return null }
}
