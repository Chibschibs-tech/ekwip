import { listOrders } from "@/lib/admin/sales"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async () => json(await listOrders()))
