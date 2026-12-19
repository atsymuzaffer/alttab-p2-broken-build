export type OrderResult = {
  ok: boolean
  orderId?: number
  canView?: boolean
  message?: string
  field?: 'name' | 'email'
  cartLink?: boolean
}

const GENERIC_ERROR = 'Sipariş oluşturulamadı, lütfen tekrar deneyin.'

export function interpretOrderResponse(status: number, data: any): OrderResult {
  const id = Number(data?.id)
  if (status >= 200 && status < 300 && Number.isInteger(id) && id > 0) return { ok: true, orderId: id, canView: data.canView === true }

  const serverMessage = typeof data?.error === 'string' && data.error ? data.error : GENERIC_ERROR
  if (data?.field === 'name' || data?.field === 'email') {
    return { ok: false, message: serverMessage, field: data.field, cartLink: false }
  }
  if (data?.productName) {
    return {
      ok: false,
      message: `"${data.productName}" için yeterli stok yok. Lütfen sepetinizdeki adedi azaltın.`,
      cartLink: true,
    }
  }
  const cartLink = status === 409 || !!data?.productId || data?.field === 'coupon'
  return { ok: false, message: status >= 500 || status < 400 ? GENERIC_ERROR : serverMessage, cartLink }
}
