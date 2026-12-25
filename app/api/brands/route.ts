import { requireAdmin } from "@/lib/admin-guard"
import { sql, generateId, formatDate } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const active = searchParams.get("active")

    // Use template strings for better compatibility
    let brands
    try {
      if (active === "true") {
        brands = await sql`
          SELECT * FROM brands 
          WHERE is_active = true
          ORDER BY name ASC
        `
      } else {
        // Get all brands
        brands = await sql`
          SELECT * FROM brands 
          ORDER BY name ASC
        `
      }
    } catch (dbError: any) {
      console.error("Database error fetching brands:", dbError)
      // If table doesn't exist or connection fails, return empty array
      if (dbError.message?.includes("does not exist") || dbError.message?.includes("connection")) {
        console.warn("Brands table may not exist or database connection failed. Returning empty array.")
        return NextResponse.json([])
      }
      throw dbError
    }

    const transformedBrands = (brands || []).map((b: any) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      description: b.description,
      logo: b.logo,
      website: b.website,
      isActive: b.is_active,
      productCount: b.product_count || 0,
      createdAt: b.created_at,
      updatedAt: b.updated_at,
    }))

    return NextResponse.json(transformedBrands)
  } catch (error: any) {
    console.error("Error fetching brands:", error)
    return NextResponse.json(
      { error: "Failed to fetch brands", details: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const denied = requireAdmin(request)
  if (denied) return denied
  try {
    const body = await request.json()
    const id = generateId("brand")
    const now = formatDate()

    const result = await sql`
      INSERT INTO brands (
        id, name, slug, description, logo, website, is_active, created_at, updated_at
      ) VALUES (
        ${id}, ${body.name}, ${body.slug}, ${body.description || null}, 
        ${body.logo || null}, ${body.website || null}, ${body.isActive !== false}, ${now}, ${now}
      )
      RETURNING *
    `

    return NextResponse.json(result[0], { status: 201 })
  } catch (error) {
    console.error("Error creating brand:", error)
    return NextResponse.json({ error: "Failed to create brand" }, { status: 500 })
  }
}
