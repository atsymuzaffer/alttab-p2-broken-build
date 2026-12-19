import { describe, it, expect } from 'vitest'
import { interpretOrderResponse } from '@/helpers/checkout_helpers'

describe('interpretOrderResponse', () => {
  it('başarılı siparişte sipariş numarasını döner', () => {
    expect(interpretOrderResponse(201, { id: 42, total: 120, canView: true })).toEqual({ ok: true, orderId: 42, canView: true })
  })

  it('oturumu açılmayan müşteri için detay bağlantısı istenmez', () => {
    expect(interpretOrderResponse(201, { id: 43, total: 120, canView: false })).toEqual({ ok: true, orderId: 43, canView: false })
    expect(interpretOrderResponse(201, { id: 43, total: 120 }).canView).toBe(false)
  })

  it('boş ad soyad ve geçersiz e-posta ilgili alana bağlanır', () => {
    expect(interpretOrderResponse(400, { error: 'Ad soyad zorunludur.', field: 'name' })).toEqual({
      ok: false,
      message: 'Ad soyad zorunludur.',
      field: 'name',
      cartLink: false,
    })
    expect(interpretOrderResponse(400, { error: 'Geçerli bir e-posta adresi girin.', field: 'email' })).toMatchObject({
      ok: false,
      field: 'email',
    })
  })

  it('yetersiz stokta ürün adını yazar ve sepete dönüş bağlantısı ister', () => {
    const r = interpretOrderResponse(409, { error: 'Yetersiz stok: Termos', productId: 8, productName: 'Termos' })
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/Termos/)
    expect(r.cartLink).toBe(true)
    expect(r.field).toBeUndefined()
  })

  it('satıştan kalkan ürün ve geçersiz kupon için de sepete yönlendirir', () => {
    expect(interpretOrderResponse(409, { error: 'artık satışta değil', productId: 3 }).cartLink).toBe(true)
    expect(interpretOrderResponse(400, { error: 'Kupon kodu geçersiz.', field: 'coupon' })).toMatchObject({
      ok: false,
      cartLink: true,
    })
  })

  it.each([
    [500, { error: 'Sipariş oluşturulamadı, lütfen tekrar deneyin.' }],
    [500, {}],
    [502, null],
    [200, {}],
    [200, { id: 'abc' }],
    [201, { error: 'x' }],
  ])('beklenmeyen yanıtta (%s) asla başarı dönmez', (status, data) => {
    const r = interpretOrderResponse(status, data)
    expect(r.ok).toBe(false)
    expect(r.orderId).toBeUndefined()
    expect(r.message).toBeTruthy()
  })
})
