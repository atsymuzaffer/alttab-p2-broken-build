'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatTL } from '@/utils/money'
import { lowStockProducts } from '@/helpers/stock_helpers'
import { LOW_STOCK_THRESHOLD } from '@/lib/config'

export default function AdminPanel() {
  const router = useRouter()
  const [saved, setSaved] = useState<any[]>([])
  const [edits, setEdits] = useState<Record<number, Record<string, any>>>({})
  const [msg, setMsg] = useState('')

  useEffect(() => {
    load()
  }, [])

  async function call(url: string, init?: RequestInit) {
    const res = await fetch(url, init)
    if (res.status === 401) router.refresh()
    return res
  }

  async function load() {
    const res = await call('/api/admin/products', { cache: 'no-store' })
    if (!res.ok) return
    setSaved(await res.json())
  }

  async function saveStock(p: any) {
    const res = await call('/api/admin/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: p.id, stock: p.stock }),
    })
    setMsg(res.ok ? p.name + ' stoğu güncellendi' : p.name + ' stoğu güncellenemedi')
    if (res.ok) afterSave(await res.json(), 'stock', p.stock)
  }

  async function savePrice(p: any) {
    const res = await call('/api/admin/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, price: p.price }),
    })
    setMsg(res.ok ? p.name + ' fiyatı güncellendi' : p.name + ' fiyatı güncellenemedi')
    if (res.ok) afterSave(await res.json(), 'price', p.price)
  }

  async function logout() {
    await fetch('/api/admin/login', { method: 'DELETE' })
    router.refresh()
  }

  function afterSave(updated: any, field: string, submitted: any) {
    setSaved((list) => list.map((x) => (x.id === updated.id ? updated : x)))
    setEdits((all) => {
      const draft = all[updated.id] ?? {}
      if (draft[field] !== submitted) return all
      const { [field]: _, ...rest } = draft
      return { ...all, [updated.id]: rest }
    })
    load()
  }

  const lowStock = lowStockProducts(saved)
  const products = saved.map((p) => ({ ...p, ...edits[p.id] }))

  function setField(id: number, field: string, value: any) {
    setEdits((all) => ({ ...all, [id]: { ...all[id], [field]: value } }))
  }

  return (
    <div>
      <h1>Ürün / Stok Yönetimi</h1>
      <button className="secondary" onClick={logout}>
        Çıkış
      </button>
      {msg && <div className="alert ok">{msg}</div>}
      {lowStock.length > 0 && (
        <div className="alert warn" role="status">
          <strong>Düşük stok uyarısı</strong> (stok {LOW_STOCK_THRESHOLD} ve altı):
          <ul style={{ margin: '6px 0 0' }}>
            {lowStock.map((p) => (
              <li key={p.id}>
                {p.name}: {p.stock === 0 ? 'tükendi' : p.stock + ' adet'}
              </li>
            ))}
          </ul>
        </div>
      )}
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Ürün</th>
            <th>Kategori</th>
            <th>Fiyat</th>
            <th>Stok</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className={lowStock.some((l) => l.id === p.id) ? 'low-stock' : undefined}>
              <td>{p.id}</td>
              <td>{p.name}</td>
              <td>{p.category}</td>
              <td>
                <input
                  type="number"
                  step="0.01"
                  value={p.price}
                  onChange={(e) => setField(p.id, 'price', e.target.value)}
                  style={{ width: 100 }}
                />{' '}
                <button className="secondary" onClick={() => savePrice(p)}>
                  Kaydet
                </button>
                <div className="muted">{formatTL(Number(p.price))}</div>
              </td>
              <td>
                <input
                  type="number"
                  value={p.stock}
                  onChange={(e) => setField(p.id, 'stock', e.target.value)}
                  style={{ width: 80 }}
                />{' '}
                <button className="secondary" onClick={() => saveStock(p)}>
                  Kaydet
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
