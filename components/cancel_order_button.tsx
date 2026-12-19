'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CancelOrderButton({ orderId }: { orderId: number }) {
  const router = useRouter()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function cancel() {
    if (!confirm('Siparişi iptal etmek istediğinize emin misiniz?')) return
    setSending(true)
    setError('')
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (res.ok) return router.refresh()
      setError(data.error || 'Sipariş iptal edilemedi, lütfen tekrar deneyin.')
    } catch {
      setError('Sunucuya ulaşılamadı, lütfen tekrar deneyin.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <button className="secondary" onClick={cancel} disabled={sending}>
        {sending ? 'İptal ediliyor...' : 'Siparişi iptal et'}
      </button>
      {error && <div className="alert err">{error}</div>}
    </div>
  )
}
