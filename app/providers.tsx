"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { paths } from "@/vitrine/navigation.mjs"
import { AuthProvider } from "@/contexts/auth-context"
import { NeedsListProvider } from "@/contexts/cart-context"
import { LanguageProvider } from "@/contexts/language-context"
import { ProductsProvider } from "@/contexts/products-context"
import { CategoriesProvider } from "@/contexts/categories-context"
import { BrandsProvider } from "@/contexts/brands-context"
import { AttributesProvider } from "@/contexts/attributes-context"
import { Toaster } from "@/components/ui/toaster"
import { DataSync } from "@/components/data-sync"
import { WhatsAppButton } from "@/components/whatsapp-button"

const editorialPaths = new Set(Object.values(paths))

export default function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  // The public site only needs static content. Keep the storefront and portal providers together.
  if (editorialPaths.has(pathname)) return <>{children}</>
  return (
    <LanguageProvider>
      <AuthProvider>
        <ProductsProvider>
          <CategoriesProvider>
            <BrandsProvider>
              <AttributesProvider>
                <NeedsListProvider>
                  <DataSync />
                  {children}
                  <WhatsAppButton />
                  <Toaster />
                </NeedsListProvider>
              </AttributesProvider>
            </BrandsProvider>
          </CategoriesProvider>
        </ProductsProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
