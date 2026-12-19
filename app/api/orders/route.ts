import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { getCart, getCouponCode, saveCart, saveCouponCode } from '@/lib/cart'
import { createOrder, OrderError } from '@/lib/orders'
import { getCustomerId, setCustomerSession } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function GET() {
  const customerId = await getCustomerId()
  if (!customerId) return NextResponse.json([])
  const orders = await prisma.order.findMany({
    where: { customerId },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(orders)
}

export async function POST(req: Request) {
  try {
    const body: any = await req.json().catch(() => ({}))
    const sessionCustomerId = await getCustomerId()
    const { order, customerCreated } = await createOrder({
      name: body.name,
      email: body.email,
      couponCode: await getCouponCode(),
      cart: await getCart(),
    })

    // TODO: müşteriye e-posta gönder
    await saveCart([])
    await saveCouponCode(null)
    const canView = customerCreated || order.customerId === sessionCustomerId
    if (canView) await setCustomerSession(order.customerId)

    return NextResponse.json({ id: order.id, total: order.total, canView }, { status: 201 })
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message, ...err.details }, { status: err.status })
    }
    console.error('order error', err)
    return NextResponse.json({ error: 'Sipariş oluşturulamadı, lütfen tekrar deneyin.' }, { status: 500 })
  }
}
