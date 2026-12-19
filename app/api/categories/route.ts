import { NextResponse } from 'next/server'
import prisma from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const rows = await prisma.product.findMany({ distinct: ['category'], select: { category: true } })
  return NextResponse.json(rows.map((r) => r.category).sort((a, b) => a.localeCompare(b, 'tr')))
}
