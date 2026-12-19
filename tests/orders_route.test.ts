import { describe, it, expect, vi, beforeEach } from 'vitest'

const cookieSet = vi.fn()
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: cookieSet }) }))
vi.mock('@/lib/cart', () => ({
  getCart: vi.fn(async () => [{ productId: 1, quantity: 1 }]),
  saveCart: vi.fn(),
  getCouponCode: vi.fn(async () => 'HOSGELDIN10'),
  saveCouponCode: vi.fn(),
}))
vi.mock('@/lib/orders', async (orig) => ({ ...(await orig<typeof import('@/lib/orders')>()), createOrder: vi.fn() }))

import { POST } from '@/app/api/orders/route'
import { createOrder, OrderError } from '@/lib/orders'
import { saveCart, saveCouponCode } from '@/lib/cart'

const post = () => POST(new Request('http://x/api/orders', { method: 'POST', body: JSON.stringify({ name: 'A', email: 'a@b.co' }) }))

describe('POST /api/orders', () => {
  beforeEach(() => vi.clearAllMocks())

  it('beklenmeyen hatada 500 döner, iç detay sızdırmaz ve sepeti silmez', async () => {
    vi.mocked(createOrder).mockRejectedValue(new Error('SQLITE_BUSY: secret internals'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await post()
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.id).toBeUndefined()
    expect(body.error).not.toMatch(/SQLITE/)
    expect(saveCart).not.toHaveBeenCalled()
    expect(saveCouponCode).not.toHaveBeenCalled()
  })

  it('iş kuralı hatasında 4xx ve ürün bilgisini döner', async () => {
    vi.mocked(createOrder).mockRejectedValue(new OrderError('Yetersiz stok: Termos', 409, { productId: 8, productName: 'Termos' }))

    const res = await post()
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'Yetersiz stok: Termos', productId: 8, productName: 'Termos' })
  })

  it('alan doğrulama hatasında 400 ve hatalı alanı döner, sepeti silmez', async () => {
    vi.mocked(createOrder).mockRejectedValue(new OrderError('Ad soyad zorunludur.', 400, { field: 'name' }))

    const res = await post()
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Ad soyad zorunludur.', field: 'name' })
    expect(saveCart).not.toHaveBeenCalled()
  })

  it('başarılı siparişte 201 ve sipariş id döner', async () => {
    vi.mocked(createOrder).mockResolvedValue({ order: { id: 42, total: 120, customerId: 7 }, customerCreated: true } as any)

    const res = await post()
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: 42, total: 120, canView: true })
    expect(saveCart).toHaveBeenCalledWith([])
    expect(saveCouponCode).toHaveBeenCalledWith(null)
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ couponCode: 'HOSGELDIN10' }))
    expect(cookieSet).toHaveBeenCalledWith('customer_session', expect.stringMatching(/^customer:7\./), expect.objectContaining({ httpOnly: true }))
  })

  it('var olan başka bir müşterinin e-postasıyla verilen siparişte o müşterinin oturumu açılmaz', async () => {
    vi.mocked(createOrder).mockResolvedValue({ order: { id: 43, total: 120, customerId: 1 }, customerCreated: false } as any)

    const res = await post()
    expect(res.status).toBe(201)
    expect((await res.json()).canView).toBe(false)
    expect(cookieSet).not.toHaveBeenCalled()
  })
})
