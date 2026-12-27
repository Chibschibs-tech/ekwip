import { listSheets } from "@/lib/admin/fiches"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async () => json(await listSheets()))
