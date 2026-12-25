import { listFamilies } from "@/lib/admin/taxonomy"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async () => json(await listFamilies()))
