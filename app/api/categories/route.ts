import { requireAdmin } from "@/lib/admin-guard"
import { sql, generateId, formatDate } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const active = searchParams.get("active")
    const parentId = searchParams.get("parentId")

    // Use template strings for better compatibility
    let categories
    try {
      if (active === "true" && parentId) {
        if (parentId === "null") {
          categories = await sql`
            SELECT * FROM categories 
            WHERE is_active = true AND parent_id IS NULL
            ORDER BY sort_order ASC, name ASC
          `
        } else {
          categories = await sql`
            SELECT * FROM categories 
            WHERE is_active = true AND parent_id = ${parentId}
            ORDER BY sort_order ASC, name ASC
          `
        }
      } else if (active === "true") {
        categories = await sql`
          SELECT * FROM categories 
          WHERE is_active = true
          ORDER BY sort_order ASC, name ASC
        `
      } else if (parentId) {
        if (parentId === "null") {
          categories = await sql`
            SELECT * FROM categories 
            WHERE parent_id IS NULL
            ORDER BY sort_order ASC, name ASC
          `
        } else {
          categories = await sql`
            SELECT * FROM categories 
            WHERE parent_id = ${parentId}
            ORDER BY sort_order ASC, name ASC
          `
        }
      } else {
        // Get all categories
        categories = await sql`
          SELECT * FROM categories 
          ORDER BY sort_order ASC, name ASC
        `
      }
    } catch (dbError: any) {
      console.error("Database error fetching categories:", dbError)
      // If table doesn't exist or connection fails, return empty array
      if (dbError.message?.includes("does not exist") || dbError.message?.includes("connection")) {
        console.warn("Categories table may not exist or database connection failed. Returning empty array.")
        return NextResponse.json([])
      }
      throw dbError
    }

    // Transform to match frontend types
    const transformedCategories = (categories || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      parentId: c.parent_id,
      familyId: c.family_id,
      categoryType: c.category_type,
      image: c.image,
      icon: c.icon,
      order: c.sort_order,
      isActive: c.is_active,
      productCount: c.product_count || 0,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    }))

    return NextResponse.json(transformedCategories)
  } catch (error: any) {
    console.error("Error fetching categories:", error)
    return NextResponse.json(
      { error: "Failed to fetch categories", details: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const denied = requireAdmin(request)
  if (denied) return denied
  try {
    const body = await request.json()
    const id = generateId("cat")
    const now = formatDate()

    const result = await sql`
      INSERT INTO categories (
        id, name, slug, description, parent_id, family_id, category_type, image, icon, sort_order, is_active, created_at, updated_at
      ) VALUES (
        ${id}, ${body.name}, ${body.slug}, ${body.description || null}, ${body.parentId || null}, 
        ${body.familyId || null}, ${body.categoryType || 'category'},
        ${body.image || null}, ${body.icon || null}, ${body.order || 0}, ${body.isActive !== false}, ${now}, ${now}
      )
      RETURNING *
    `

    const c = result[0]
    const transformedCategory = {
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      parentId: c.parent_id,
      familyId: c.family_id,
      categoryType: c.category_type,
      image: c.image,
      icon: c.icon,
      order: c.sort_order,
      isActive: c.is_active,
      productCount: c.product_count,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    }

    return NextResponse.json(transformedCategory, { status: 201 })
  } catch (error) {
    console.error("Error creating category:", error)
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 })
  }
}
