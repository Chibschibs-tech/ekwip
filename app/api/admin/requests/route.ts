import { listRequests } from "@/lib/admin/sales"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async () => json(await listRequests()))
