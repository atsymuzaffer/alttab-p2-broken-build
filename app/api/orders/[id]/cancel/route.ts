import { NextResponse } from 'next/server'
import { cancelOrder, OrderError } from '@/lib/orders'
import { getCustomerId } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    return NextResponse.json(await cancelOrder(id, await getCustomerId()))
  } catch (err) {
    if (err instanceof OrderError) {
      return NextResponse.json({ error: err.message, ...err.details }, { status: err.status })
    }
    console.error('cancel error', err)
    return NextResponse.json({ error: 'Sipariş iptal edilemedi, lütfen tekrar deneyin.' }, { status: 500 })
  }
}
