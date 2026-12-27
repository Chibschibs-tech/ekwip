import { overview } from "@/lib/admin/suppliers/store"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async () => json(await overview()))
