import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { getCart, saveCouponCode } from '@/lib/cart'
import { checkCoupon } from '@/lib/coupons'
import { calcCartTotal } from '@/helpers/cartHelpers'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const body: any = await req.json().catch(() => ({}))
  const lines = await getCart()
  const products = await prisma.product.findMany({ where: { id: { in: lines.map((l) => l.productId) } } })
  const items = lines.flatMap((l) => {
    const product = products.find((p) => p.id === l.productId)
    return product ? [{ ...l, product }] : []
  })

  const check = await checkCoupon(body.code, calcCartTotal(items).subtotal)
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 })
  await saveCouponCode(check.coupon.code)
  return NextResponse.json({ coupon: check.coupon })
}

export async function DELETE() {
  await saveCouponCode(null)
  return NextResponse.json({ ok: true })
}
