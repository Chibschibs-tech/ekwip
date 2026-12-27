import { lock } from "@/lib/admin/suppliers/schemas"
import { readLock, setLock } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

type Params = { id: string }
export const maxDuration = 60

export const GET = adminRoute<Params>(async (_request, { params }) => json(await readLock(params.id)))

export const PUT = adminRoute<Params>(async (request, { params, session }) =>
  json(await setLock(params.id, (await readJson(request, lock)).locked, session.email)))
