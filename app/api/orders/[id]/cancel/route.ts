import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { findCustomerOrder } from '@/lib/orders'
import { getCustomerId } from '@/lib/auth'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const owned = await findCustomerOrder(id, await getCustomerId())
  if (!owned) {
    return NextResponse.json({ error: 'Sipariş bulunamadı' }, { status: 404 })
  }
  const order = await prisma.order.update({
    where: { id: owned.id },
    data: { status: 'CANCELLED' },
  })
  return NextResponse.json(order)
}
