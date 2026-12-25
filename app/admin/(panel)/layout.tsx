import type { ReactNode } from "react"
import { AdminShell } from "@/components/admin/shell"
import { requireAdmin } from "@/lib/auth/require-admin"

export const dynamic = "force-dynamic"

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin()
  return <AdminShell email={session.email}>{children}</AdminShell>
}
