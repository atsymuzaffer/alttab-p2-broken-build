import type { Prisma } from '@prisma/client'
import prisma from './db'

export type CouponCheck = { ok: boolean; coupon?: { code: string; percent: number }; error?: string }

const amount = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function normalizeCouponCode(code: unknown) {
  return String(code ?? '').trim().toUpperCase()
}

export async function checkCoupon(
  rawCode: unknown,
  subtotal: number,
  db: Prisma.TransactionClient = prisma,
  now = new Date(),
): Promise<CouponCheck> {
  const code = normalizeCouponCode(rawCode)
  if (!code) return { ok: false, error: 'Kupon kodu girin.' }
  const coupon = await db.coupon.findUnique({ where: { code } })
  if (!coupon || !coupon.active) return { ok: false, error: 'Kupon kodu geçersiz.' }
  if (coupon.expiresAt && coupon.expiresAt < now) return { ok: false, error: 'Bu kuponun süresi dolmuş.' }
  if (coupon.minTotal && subtotal < coupon.minTotal) {
    return { ok: false, error: `Bu kupon ${amount.format(coupon.minTotal)} ₺ ve üzeri siparişlerde geçerli.` }
  }
  return { ok: true, coupon: { code: coupon.code, percent: coupon.percent } }
}
