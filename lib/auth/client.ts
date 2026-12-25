import { sign, verify } from "./token"

export const CLIENT_COOKIE = "ekwip_client"
export const CLIENT_SESSION_SECONDS = 3 * 24 * 60 * 60
export const LINK_MINUTES = 20

// L’adresse e-mail est l’identité : seul son titulaire reçoit le lien, et il n’y a aucun mot de passe à conserver.
export const createLinkToken = (email: string) => sign("client-link", { sub: email }, LINK_MINUTES * 60)
export const createClientSession = (email: string) => sign("client", { sub: email }, CLIENT_SESSION_SECONDS)

const subject = (payload: Record<string, unknown> | null) => (typeof payload?.sub === "string" ? payload.sub : null)
export const readLinkToken = (token: string | undefined | null) => subject(verify("client-link", token))
export const readClientSession = (token: string | undefined | null) => subject(verify("client", token))
