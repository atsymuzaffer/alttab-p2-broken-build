import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { sign, unsign, safeEqual } from './session'
import { ADMIN_COOKIE, ADMIN_SESSION_HOURS, CUSTOMER_COOKIE } from './config'

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge,
})

export function checkAdminPassword(password: unknown) {
  const expected = process.env.ADMIN_PASSWORD
  return !!expected && typeof password === 'string' && safeEqual(password, expected)
}

export async function startAdminSession() {
  const maxAge = ADMIN_SESSION_HOURS * 60 * 60
  const store = await cookies()
  store.set(ADMIN_COOKIE, sign(`admin:${Date.now() + maxAge * 1000}`), cookieOptions(maxAge))
}

export async function endAdminSession() {
  const store = await cookies()
  store.delete(ADMIN_COOKIE)
}

export async function isAdmin() {
  const store = await cookies()
  const m = /^admin:(\d+)$/.exec(unsign(store.get(ADMIN_COOKIE)?.value) ?? '')
  return !!m && Number(m[1]) > Date.now()
}

export async function requireAdmin() {
  return (await isAdmin()) ? null : NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
}

export async function getCustomerId(): Promise<number | null> {
  const store = await cookies()
  const m = /^customer:(\d+)$/.exec(unsign(store.get(CUSTOMER_COOKIE)?.value) ?? '')
  return m ? Number(m[1]) : null
}

export async function setCustomerSession(customerId: number) {
  const store = await cookies()
  store.set(CUSTOMER_COOKIE, sign(`customer:${customerId}`), cookieOptions(60 * 60 * 24 * 365))
}
