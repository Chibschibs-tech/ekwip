"use client"

import { useEffect } from "react"
import { mount } from "./interactions"

export function Interactions({ section }: { section: string }) {
  useEffect(() => {
    const root = document.getElementById("vitrine")
    if (root) return mount(root)
  }, [section])
  return null
}
