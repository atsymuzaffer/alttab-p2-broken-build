import prisma from '@/lib/db'

export async function resetDb() {
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.customer.deleteMany()
  await prisma.product.deleteMany()
  await prisma.coupon.deleteMany()
}

export function createProduct(data: { name: string; price: number; stock: number; category?: string; description?: string }) {
  return prisma.product.create({ data })
}

export { prisma }
