"use client"

import type React from "react"
import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Trash2, Plus, Minus, Send, ShoppingCart } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useCart } from "@/contexts/cart-context"
import { useToast } from "@/hooks/use-toast"

export default function NeedsListPage() {
  const { items, removeItem, updateQuantity, clearCart, totalItems } = useCart()
  const { toast } = useToast()

  const [contactInfo, setContactInfo] = useState({
    name: "",
    email: "",
    company: "",
    phone: "",
    message: "",
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [saved, setSaved] = useState<{id: string; mail: string} | null>(null)
  const [problem, setProblem] = useState("")
  const token = useRef<string | undefined>(undefined)

  const getSubtotal = () => {
    return items.reduce((total, item) => total + item.product.price * item.quantity, 0)
  }

  const getTTC = () => {
    return getSubtotal() * 1.2
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setContactInfo((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    setProblem("")
    setIsSubmitting(true)

    try {
      token.current ||= window.crypto?.randomUUID?.()
      const payload = {
        token: token.current,
        ...contactInfo,
        items: items.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          sku: item.product.sku,
          unitPrice: item.product.price,
          quantity: item.quantity,
          subtotal: item.product.price * item.quantity,
        })),
        subtotalHT: getSubtotal(),
        totalTTC: getTTC(),
      }

      const res = await fetch("/api/quote-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const result = await res.json()
      if (!res.ok || !result.success || !result.id) {
        setProblem(result.error || "Enregistrement non confirmé. Votre liste est conservée.")
        return
      }
      setSaved(result)
      token.current = undefined
      clearCart()
    } catch {
      setProblem("Enregistrement non confirmé. Votre liste est conservée.")
      toast({
        title: "Erreur",
        description: "Impossible d'envoyer la demande. Veuillez réessayer.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (saved) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="p-8">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Demande de devis enregistrée</h2>
            <p className="text-gray-600 mb-6">
              Référence : <strong className="break-all">{saved.id}</strong><br />
              {saved.mail === "accepted" ? "Nous allons étudier votre liste de besoins." :
                <>Confirmation par e-mail non garantie. Conservez votre référence ou <a className="underline" href={"mailto:sales@ekwip.ma?subject=" + encodeURIComponent("Suivi du devis " + saved.id)}>écrivez-nous</a>.</>}
            </p>
            <div className="space-y-3">
              <Link href="/boutique">
                <Button className="w-full bg-[#1f3b57] hover:bg-[#1f3b57]/90">Continuer mes achats</Button>
              </Link>
              <Button
                variant="outline"
                className="w-full bg-transparent"
                onClick={() => {
                  setSaved(null)
                  setContactInfo({ name: "", email: "", company: "", phone: "", message: "" })
                }}
              >
                Nouvelle demande
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="py-12 px-4 md:px-6 lg:px-8 bg-white border-b">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Ma liste de besoins</h1>
              <p className="text-gray-600">Vérifiez vos équipements sélectionnés et demandez un devis personnalisé</p>
            </div>
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-[#1f3b57]" />
              <Badge variant="secondary">
                {totalItems} article{totalItems > 1 ? "s" : ""}
              </Badge>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-8">
        {items.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Votre liste est vide</h2>
              <p className="text-gray-600 mb-6">
                Parcourez notre boutique et ajoutez des équipements à votre liste de besoins.
              </p>
              <Link href="/boutique">
                <Button className="bg-[#1f3b57] hover:bg-[#1f3b57]/90">Parcourir la boutique</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Cart items */}
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Équipements sélectionnés</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {items.map((item, index) => (
                    <div key={item.product.id}>
                      <div className="flex items-start space-x-4">
                        <div className="flex-shrink-0">
                          <Image
                            src={item.product.thumbnail || item.product.images?.[0] || "/placeholder.svg"}
                            alt={item.product.name}
                            width={80}
                            height={80}
                            className="rounded-lg bg-gray-100 p-2"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-lg font-semibold text-gray-900">{item.product.name}</h3>
                              <p className="text-sm text-gray-500">SKU: {item.product.sku}</p>
                              <p className="text-lg font-bold text-[#1f3b57] mt-1">
                                {item.product.price.toFixed(2)} DH HT
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItem(item.product.id)}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>

                          <div className="flex items-center space-x-2 mt-4">
                            <Label className="text-sm font-medium">Quantité :</Label>
                            <div className="flex items-center space-x-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>

                          <div className="mt-3 text-sm text-gray-600">
                            Sous-total :{" "}
                            <span className="font-semibold">
                              {(item.product.price * item.quantity).toFixed(2)} DH HT
                            </span>
                          </div>
                        </div>
                      </div>
                      {index < items.length - 1 && <Separator className="mt-6" />}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Summary + Form */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Récapitulatif</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {items.map((item) => (
                    <div key={item.product.id} className="flex justify-between text-sm">
                      <span className="text-gray-600 truncate mr-2">
                        {item.product.name} × {item.quantity}
                      </span>
                      <span className="font-medium whitespace-nowrap">
                        {(item.product.price * item.quantity).toFixed(2)} DH
                      </span>
                    </div>
                  ))}
                  <Separator />
                  <div className="flex justify-between font-medium">
                    <span>Total HT</span>
                    <span>{getSubtotal().toFixed(2)} DH</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total TTC</span>
                    <span>{getTTC().toFixed(2)} DH</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Demander un devis</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {problem && <p role="alert" className="text-sm text-red-700">{problem} <a className="underline" href="mailto:sales@ekwip.ma">Contacter Ekwip</a></p>}
                    <div>
                      <Label htmlFor="name">Nom complet *</Label>
                      <Input id="name" name="name" minLength={2} maxLength={120} required value={contactInfo.name} onChange={handleInputChange} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="email">Email *</Label>
                      <Input id="email" name="email" type="email" maxLength={254} required value={contactInfo.email} onChange={handleInputChange} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="company">Entreprise *</Label>
                      <Input id="company" name="company" maxLength={160} required value={contactInfo.company} onChange={handleInputChange} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="phone">Téléphone</Label>
                      <Input id="phone" name="phone" maxLength={50} type="tel" value={contactInfo.phone} onChange={handleInputChange} className="mt-1" />
                    </div>
                    <div>
                      <Label htmlFor="message">Message</Label>
                      <Textarea id="message" name="message" maxLength={4000} rows={3} value={contactInfo.message} onChange={handleInputChange} placeholder="Précisez vos besoins spécifiques..." className="mt-1" />
                    </div>
                    <Button type="submit" disabled={isSubmitting} className="w-full bg-[#1f3b57] hover:bg-[#1f3b57]/90">
                      {isSubmitting ? "Envoi en cours..." : (
                        <>
                          Demander un devis
                          <Send className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
