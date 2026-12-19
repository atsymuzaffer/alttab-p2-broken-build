import { describe, it, expect, beforeAll } from 'vitest'
import { GET as search } from '@/app/api/search/route'
import { GET as categories } from '@/app/api/categories/route'
import { resetDb, createProduct } from './setup/db'

const names = async (query: string) =>
  (await (await search(new Request('http://x/api/search?' + query))).json()).map((p: any) => p.name)

describe('aramada kategori filtresi', () => {
  beforeAll(async () => {
    await resetDb()
    await createProduct({ name: 'French Press', description: '600 ml cam', price: 249.99, stock: 3, category: 'mutfak' })
    await createProduct({ name: 'Kahve Çekirdeği', description: 'Orta kavrum', price: 333.33, stock: 25, category: 'mutfak' })
    await createProduct({ name: 'Termos', description: 'Paslanmaz çelik, cam yok', price: 83.33, stock: 60, category: 'outdoor' })
    await createProduct({ name: 'Mekanik Klavye', description: 'TR Q düzen', price: 1333.33, stock: 4, category: 'elektronik' })
    await createProduct({ name: 'Çay Bardağı', description: 'İnce belli cam', price: 50, stock: 30, category: 'çay' })
  })

  it('yalnız kategori seçilince o kategorinin ürünleri listelenir', async () => {
    expect(await names('category=mutfak')).toEqual(['French Press', 'Kahve Çekirdeği'])
  })

  it('metin ve kategori birlikte uygulanır', async () => {
    expect(await names('q=cam')).toEqual(['Çay Bardağı', 'French Press', 'Termos'])
    expect(await names('q=cam&category=mutfak')).toEqual(['French Press'])
    expect(await names('q=klavye&category=mutfak')).toEqual([])
  })

  it('olmayan kategori boş liste döner', async () => {
    expect(await names('category=yok-boyle')).toEqual([])
    expect(await names('q=cam&category=yok-boyle')).toEqual([])
  })

  it('boş kategori ("Tümü") filtreyi kaldırır', async () => {
    expect(await names('category=')).toHaveLength(5)
    expect(await names('q=cam&category=')).toHaveLength(3)
  })

  it('kategori listesi tekrarsız ve alfabetiktir', async () => {
    expect(await (await categories()).json()).toEqual(['çay', 'elektronik', 'mutfak', 'outdoor'])
  })
})
