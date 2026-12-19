'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLogin() {
  const router = useRouter()
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')

  async function login(e: any) {
    e.preventDefault()
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    })
    if (res.ok) {
      router.refresh()
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg(data.error || 'Giriş yapılamadı')
    }
  }

  return (
    <form onSubmit={login} className="card" style={{ maxWidth: 320 }}>
      <h2>Yönetici girişi</h2>
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Şifre" />{' '}
      <button type="submit">Giriş</button>
      {msg && <p className="alert err">{msg}</p>}
    </form>
  )
}
