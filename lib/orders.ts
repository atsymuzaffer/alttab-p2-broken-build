import prisma from './db'
import { computeOrderTotals } from '@/utils/order_utils'
import { isValidEmail } from '@/helpers/cartHelpers'
import type { CartLine } from '@/utils/cart_cookie'

export class OrderError extends Error {
  constructor(
    message: string,
    public status = 400,
    public details: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

export type CreateOrderInput = {
  name?: string
  email?: string
  cart: CartLine[]
}

export async function createOrder(input: CreateOrderInput) {
  const name = String(input.name ?? '').trim()
  const email = String(input.email ?? '').trim()

  if (!name) throw new OrderError('Ad soyad zorunludur.', 400, { field: 'name' })
  if (!isValidEmail(email)) throw new OrderError('Geçerli bir e-posta adresi girin.', 400, { field: 'email' })
  if (!input.cart.length) throw new OrderError('Sepetiniz boş', 400)

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { id: { in: input.cart.map((c) => c.productId) } },
    })

    const lines = input.cart.map((c) => {
      const p = products.find((x) => x.id === c.productId)
      if (!p) {
        throw new OrderError('Sepetinizdeki bir ürün artık satışta değil. Lütfen sepetinizi güncelleyin.', 409, {
          productId: c.productId,
        })
      }
      return { productId: p.id, name: p.name, price: p.price, quantity: c.quantity }
    })

    for (const l of lines) {
      const { count } = await tx.product.updateMany({
        where: { id: l.productId, stock: { gte: l.quantity } },
        data: { stock: { decrement: l.quantity } },
      })
      if (count === 0) {
        throw new OrderError('Yetersiz stok: ' + l.name, 409, { productId: l.productId, productName: l.name })
      }
    }

    const existing = await tx.customer.findUnique({ where: { email } })
    const customer = existing ?? (await tx.customer.create({ data: { email, full_name: name } }))

    const totals = computeOrderTotals(lines)

    const order = await tx.order.create({
      data: {
        customerId: customer.id,
        status: 'PENDING',
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total,
        items: {
          create: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.price })),
        },
      },
    })
    return { order, customerCreated: !existing }
  })
}

export async function findCustomerOrder(rawId: string, customerId: number | null) {
  if (!customerId || !/^\d{1,9}$/.test(rawId)) return null
  return prisma.order.findFirst({
    where: { id: Number(rawId), customerId },
    include: { items: { include: { product: true } }, customer: true },
  })
}
