import { NextResponse } from 'next/server'
import { checkAdminPassword, endAdminSession, startAdminSession } from '@/lib/auth'

export async function POST(req: Request) {
  const body: any = await req.json().catch(() => ({}))
  if (!checkAdminPassword(body.password)) {
    return NextResponse.json({ error: 'Hatalı şifre' }, { status: 401 })
  }
  await startAdminSession()
  return NextResponse.json({ ok: true })
}

export async function DELETE() {
  await endAdminSession()
  return NextResponse.json({ ok: true })
}
