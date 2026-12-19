import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { requireAdmin } from '@/lib/auth'

export async function POST(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body: any = await req.json()
  const product = await prisma.product.update({
    where: { id: Number(body.productId) },
    data: { stock: Number(body.stock) },
  })
  return NextResponse.json(product)
}
