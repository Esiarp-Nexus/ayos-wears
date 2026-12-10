import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { Field } from '@/components/AuthShell'
import { formatNaira } from '@/lib/format'
import { seo } from '@/lib/seo'
import { useStore } from '@/lib/store'
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase'

export const Route = createFileRoute('/shop/checkout')({
  head: () => seo({ title: 'Checkout', description: 'Submit delivery details and manual bank payment for your AYO’S WEARS order.', path: '/shop/checkout', noindex: true }),
  component: CheckoutPage,
})

function CheckoutPage() {
  const { customer, cartLines, subtotal, deliveryFee, total, updateCustomer, clearCart, storeSettings, catalogueLoading, catalogueError } = useStore()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const manual = storeSettings.manualPayment

  if (!cartLines.length) {
    return (
      <div className="glass mx-auto max-w-lg p-8 text-center">
        <h1 className="display text-3xl">No items to checkout</h1>
        <button type="button" className="btn btn-primary mt-6" onClick={() => navigate({ to: '/shop/catalogue' })}>Browse catalogue</button>
      </div>
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const phone = String(form.get('phone') ?? '').trim()
    const address = String(form.get('address') ?? '').trim()
    const city = String(form.get('city') ?? '').trim()
    const state = String(form.get('state') ?? '').trim()
    if (name.length < 2 || !/^\+?[\d\s-]{10,16}$/.test(phone) || address.length < 5 || city.length < 2 || state.length < 2) {
      setError('Complete your name, phone number and full delivery address.')
      return
    }
    if (!isSupabaseConfigured) {
      setError('Preview mode: configure Supabase before submitting a real order.')
      return
    }
    if (!isConfigured || catalogueLoading) {
      setError('Manual bank-transfer details are unavailable. Contact the store administrator before ordering.')
      return
    }

    setBusy(true)
    setError('')
    const profile = await updateCustomer({ name, phone, address, city, state })
    if (!profile.ok) {
      setBusy(false)
      setError(profile.message)
      return
    }

    const supabase = getSupabaseClient()
    if (!supabase) {
      setBusy(false)
      setError('Secure checkout is unavailable.')
      return
    }
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) {
      setBusy(false)
      setError('Please sign in again.')
      return
    }
    try {
      const response = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          customerName: name,
          customerPhone: phone,
          address,
          city,
          state,
          items: cartLines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            ...(line.size ? { size: line.size } : {}),
            ...(line.style ? { style: line.style } : {}),
          })),
        }),
      })
      const result = await response.json().catch(() => ({ message: 'Order submission failed' }))
      if (!response.ok) {
        setBusy(false)
        setError(result.message || 'Order submission failed')
        return
      }
      clearCart()
      await navigate({
        to: '/shop/checkout-success',
        search: {
          ref: result.reference,
          paymentRef: result.paymentReference,
          emailStatus: result.notifications?.email,
          whatsappStatus: result.notifications?.whatsapp,
        },
      })
    } catch {
      setError('Order submission failed due to a connection problem. Please check My Orders before retrying.')
    } finally {
      setBusy(false)
    }
  }

  const isConfigured = Boolean(manual.bankName && manual.accountName && manual.accountNumber)

  return (
    <div>
      <header>
        <p className="eyebrow">Manual payment checkout</p>
        <h1 className="display mt-2 text-5xl">Delivery & payment</h1>
      </header>

      <form onSubmit={submit} className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]" noValidate>
        <section className="glass p-5 sm:p-7">
          <p className="eyebrow">Delivery details</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Full name" id="name" defaultValue={customer?.name ?? ''} autoComplete="name" required />
            <Field label="Phone number" id="phone" type="tel" defaultValue={customer?.phone ?? ''} autoComplete="tel" required />
            <div className="sm:col-span-2"><Field label="Street address" id="address" defaultValue={customer?.address ?? ''} autoComplete="street-address" required /></div>
            <Field label="City" id="city" defaultValue={customer?.city ?? ''} autoComplete="address-level2" required />
            <Field label="State" id="state" defaultValue={customer?.state ?? ''} autoComplete="address-level1" required />
          </div>
        </section>

        <aside className="space-y-4">
          <section className="glass p-5 sm:p-6">
            <p className="eyebrow">Bank transfer</p>
            {catalogueError && <p role="alert" className="mt-3 text-sm text-rose-400">{catalogueError}</p>}
            {isConfigured ? (
              <div className="mt-4 space-y-2 text-sm">
                <p><span className="text-muted">Bank:</span> <strong>{manual.bankName}</strong></p>
                <p><span className="text-muted">Account name:</span> <strong>{manual.accountName}</strong></p>
                <p><span className="text-muted">Account number:</span> <strong>{manual.accountNumber}</strong></p>
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-300">Bank details have not been configured yet. Do not transfer until the administrator provides them.</p>
            )}
            <p className="mt-4 text-xs leading-5 text-muted">{manual.instructions}</p>
          </section>

          <section className="glass p-5 sm:p-6">
            <p className="eyebrow">Order summary</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatNaira(subtotal)}</dd></div>
              <div className="flex justify-between text-muted"><dt>Delivery</dt><dd>{formatNaira(deliveryFee)}</dd></div>
              <div className="hairline my-3" />
              <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatNaira(total)}</dd></div>
            </dl>
          </section>

          {error && <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>}
          <button type="submit" className="btn btn-primary w-full" disabled={busy || catalogueLoading || !isConfigured || !isSupabaseConfigured}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
            {catalogueLoading ? 'Loading transfer details…' : !isSupabaseConfigured ? 'Supabase setup required' : !isConfigured ? 'Bank details required' : 'Submit order'}
          </button>
        </aside>
      </form>
    </div>
  )
}
