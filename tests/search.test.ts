import { describe, it, expect, beforeAll } from 'vitest'
import { GET } from '@/app/api/search/route'
import { resetDb, createProduct } from './setup/db'

const search = async (q: string) => (await GET(new Request('http://x/api/search?q=' + encodeURIComponent(q)))).json()

describe('GET /api/search', () => {
  beforeAll(async () => {
    await resetDb()
    await createProduct({ name: 'French Press', description: '600 ml cam', price: 249.99, stock: 3 })
    await createProduct({ name: 'Termos 500ml', description: 'Paslanmaz çelik', price: 83.33, stock: 60 })
    await createProduct({ name: 'Mekanik Klavye', description: 'TR Q düzen', price: 1333.33, stock: 4 })
  })

  it('ad veya açıklamada geçen ürünleri döner', async () => {
    expect((await search('press')).map((p: any) => p.name)).toEqual(['French Press'])
    expect((await search('çelik')).map((p: any) => p.name)).toEqual(['Termos 500ml'])
  })

  it('boş aramada tüm ürünleri /api/products ile aynı şekilde döner', async () => {
    const all = await search('')
    expect(all).toHaveLength(3)
    expect(Object.keys(all[0]).sort()).toEqual(['category', 'createdAt', 'description', 'id', 'name', 'price', 'stock', 'updated_at'])
  })

  it.each(["' OR 1=1 --", "'", '%', '--', "x' UNION SELECT * FROM Customer --"])('SQL injection girdisi (%s) hata vermez ve ek kayıt döndürmez', async (q) => {
    const res = await GET(new Request('http://x/api/search?q=' + encodeURIComponent(q)))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })
})
