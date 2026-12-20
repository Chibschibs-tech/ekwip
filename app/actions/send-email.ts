"use server"

import { submit } from "@/lib/submissions"

export async function sendEmail(formData: FormData) {
  const result = await submit("contact", Object.fromEntries(formData))
  return result.body
}
