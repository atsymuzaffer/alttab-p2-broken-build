'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatTL } from '@/utils/money'
import { calcCartTotal } from '@/helpers/cartHelpers'
import { interpretOrderResponse, OrderResult } from '@/helpers/checkout_helpers'

export default function CheckoutPage() {
  const [items, setItems] = useState<any[]>([])
  const [coupon, setCoupon] = useState<{ code: string; percent: number } | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<OrderResult | null>(null)

  useEffect(() => {
    fetch('/api/cart', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || [])
        setCoupon(d.coupon || null)
      })
  }, [])

  async function submit(e: any) {
    e.preventDefault()
    setSending(true)
    setResult(null)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email }),
      })
      setResult(interpretOrderResponse(res.status, await res.json().catch(() => null)))
    } catch {
      setResult({ ok: false, message: 'Sunucuya ulaşılamadı, lütfen bağlantınızı kontrol edip tekrar deneyin.' })
    } finally {
      setSending(false)
    }
  }

  if (result?.ok) {
    return (
      <div className="alert ok">
        Siparişiniz alındı! Sipariş numaranız: <strong>#{result.orderId}</strong>.{' '}
        {result.canView && <Link href={'/orders/' + result.orderId}>Sipariş detayına git</Link>}
      </div>
    )
  }

  const totals = calcCartTotal(items, coupon?.percent)
  const fieldError = (field: 'name' | 'email') =>
    result?.field === field && <div className="field-error">{result.message}</div>

  return (
    <div>
      <h1>Sipariş Oluştur</h1>
      <p>
        {items.length} kalem ürün{coupon && ` · ${coupon.code} kuponu uygulandı`} — Ödenecek tutar:{' '}
        <strong>{formatTL(totals.total)}</strong>
      </p>
      {result && !result.field && (
        <div className="alert err" role="alert">
          {result.message}
          {result.cartLink && (
            <>
              {' '}
              <Link href="/cart">Sepete dön</Link>
            </>
          )}
        </div>
      )}
      <form onSubmit={submit} className="card" style={{ display: 'grid', gap: 10, maxWidth: 400 }} noValidate>
        <label>
          Ad Soyad
          <br />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={result?.field === 'name'}
            style={{ width: '100%' }}
          />
          {fieldError('name')}
        </label>
        <label>
          E-posta
          <br />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={result?.field === 'email'}
            style={{ width: '100%' }}
          />
          {fieldError('email')}
        </label>
        <button type="submit" disabled={sending}>
          {sending ? 'Gönderiliyor...' : 'Siparişi onayla'}
        </button>
      </form>
    </div>
  )
}
