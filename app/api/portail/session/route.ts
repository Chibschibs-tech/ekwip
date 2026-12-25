import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { CLIENT_COOKIE, CLIENT_SESSION_SECONDS, createClientSession, readLinkToken } from "@/lib/auth/client"
import { errorResponse, failure, readText } from "@/lib/http"
import { sameSite } from "@/lib/origin"

const back = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } })

/** Formulaire de la page d’accès : ouvre la session, ou la ferme sans jeton. */
export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    const form = new URLSearchParams(await readText(request, 4096))
    const jar = await cookies()
    if (form.get("action") === "fermer") {
      jar.delete(CLIENT_COOKIE)
      return back("/portail-client")
    }
    const email = readLinkToken(form.get("jeton"))
    const session = email && createClientSession(email)
    if (!session) return back("/portail-client?lien=expire")
    jar.set(CLIENT_COOKIE, session, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: CLIENT_SESSION_SECONDS,
    })
    return back("/portail-client")
  } catch (error) {
    return errorResponse(error)
  }
}
