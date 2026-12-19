import { NextResponse } from 'next/server'
import prisma from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = (searchParams.get('q') || '').trim()
  const category = (searchParams.get('category') || '').trim()
  const categoryFilter = category ? { category } : {}

  if (!q) {
    const all = await prisma.product.findMany({ where: categoryFilter, orderBy: { id: 'asc' } })
    return NextResponse.json(all)
  }

  // SQLite'ta Prisma contains LIKE'a çevrilir: yalnızca ASCII harflerde büyük/küçük harf duyarsızdır
  // (ör. "ı/I", "ş/Ş" eşleşmez); mode: 'insensitive' SQLite'ta desteklenmez.
  // Prisma SQLite'ta % ve _ karakterlerini kaçırmadığı için sonuç ayrıca alt dize olarak süzülür.
  const rows = await prisma.product.findMany({
    where: { ...categoryFilter, OR: [{ name: { contains: q } }, { description: { contains: q } }] },
    orderBy: { name: 'asc' },
  })
  const needle = q.toLowerCase()
  const matches = rows
    .filter((p) => [p.name, p.description].some((s) => s.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))

  return NextResponse.json(matches)
}
