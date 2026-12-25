import { MessageCircle } from "lucide-react"
import { whatsapp } from "@/lib/site"

export function WhatsAppFloat({ text }: { text?: string }) {
  return (
    <a href={whatsapp(text)} rel="noopener noreferrer" aria-label="Écrire à Ekwip sur WhatsApp"
      className="fixed bottom-4 right-4 z-30 grid h-[52px] w-[52px] place-items-center rounded-full bg-[#14804a] text-white shadow-lg transition-colors hover:bg-[#0f6a3c] sm:bottom-6 sm:right-6">
      <MessageCircle className="h-6 w-6" aria-hidden="true" />
    </a>
  )
}
