import { describe, it, expect } from 'vitest'
import { lowStockProducts, isLowStock } from '@/helpers/stock_helpers'
import { LOW_STOCK_THRESHOLD } from '@/lib/config'

const p = (id: number, name: string, stock: number) => ({ id, name, stock })

describe('düşük stok', () => {
  it('eşik 5 tir; 5 dahil, 6 hariç', () => {
    expect(LOW_STOCK_THRESHOLD).toBe(5)
    expect(isLowStock(p(1, 'A', 5))).toBe(true)
    expect(isLowStock(p(1, 'A', 6))).toBe(false)
    expect(isLowStock(p(1, 'A', 0))).toBe(true)
  })

  it('düşük stoklu ürünleri en az stoklu önce sıralar', () => {
    const list = [p(1, 'Termos', 60), p(2, 'USB-C Hub', 2), p(3, 'Klavye', 5), p(4, 'Lamba', 6), p(5, 'Sandalye', 0)]
    expect(lowStockProducts(list).map((x) => x.name)).toEqual(['Sandalye', 'USB-C Hub', 'Klavye'])
  })

  it('eşit stokta ada göre sıralar, girdiyi değiştirmez', () => {
    const list = [p(1, 'Zil', 3), p(2, 'Ayna', 3)]
    expect(lowStockProducts(list).map((x) => x.name)).toEqual(['Ayna', 'Zil'])
    expect(list.map((x) => x.name)).toEqual(['Zil', 'Ayna'])
  })

  it('düşük stoklu ürün yoksa boş liste döner', () => {
    expect(lowStockProducts([p(1, 'Termos', 60), p(2, 'Lamba', 6)])).toEqual([])
  })
})
