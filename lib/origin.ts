// Next peut utiliser une adresse interne pour request.url derrière un proxy.
export function sameSite(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return !["cross-site", "same-site"].includes(request.headers.get("sec-fetch-site") ?? "")
  try {
    const source = new URL(origin)
    const host = request.headers.get("host") || new URL(request.url).host
    return source.host === host && (source.protocol === "https:" ||
      (source.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(source.hostname)))
  } catch { return false }
}
