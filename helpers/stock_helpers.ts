import { LOW_STOCK_THRESHOLD } from '@/lib/config'

type StockItem = { name: string; stock: number }

export function isLowStock(p: StockItem, threshold = LOW_STOCK_THRESHOLD) {
  return p.stock <= threshold
}

export function lowStockProducts<T extends StockItem>(products: T[], threshold = LOW_STOCK_THRESHOLD): T[] {
  return products
    .filter((p) => isLowStock(p, threshold))
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name, 'tr'))
}
