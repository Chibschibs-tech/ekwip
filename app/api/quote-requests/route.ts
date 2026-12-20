import { handleSubmission } from "@/lib/submissions"

export function POST(request: Request) {
  return handleSubmission(request, "quote")
}
