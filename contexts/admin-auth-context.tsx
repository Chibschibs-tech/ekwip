"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"
import type { User } from "@/types/admin"
import type { Role } from "@/lib/rbac"
import { hasPermission, type Permission } from "@/lib/rbac"

interface AdminAuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  hasPermission: (permission: Permission) => boolean
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined)

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadSession = async () => {
    const response = await fetch("/api/admin/session", { cache: "no-store" })
    const session = await response.json()
    const now = new Date().toISOString()
    setUser(session.email ? {
      id: "1", name: "Administrateur", email: session.email, role: "super_admin",
      avatar: undefined, isActive: true, createdAt: now, updatedAt: now,
    } : null)
  }

  // Affichage seulement : l’accès est décidé par le serveur (proxy.ts et lib/admin-guard.ts).
  useEffect(() => {
    loadSession().catch(() => setUser(null)).finally(() => setIsLoading(false))
  }, [])

  const login = async (email: string, password: string) => {
    const response = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
    if (!response.ok) {
      const refusal = await response.json().catch(() => null)
      throw new Error(refusal?.error || "Connexion impossible")
    }
    await loadSession()
  }

  const logout = () => {
    fetch("/api/admin/session", { method: "DELETE" }).finally(() => window.location.assign("/admin/login"))
  }

  const checkPermission = (permission: Permission): boolean => {
    if (!user) return false
    return hasPermission(user.role as Role, permission)
  }

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        hasPermission: checkPermission,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext)
  if (context === undefined) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider")
  }
  return context
}
