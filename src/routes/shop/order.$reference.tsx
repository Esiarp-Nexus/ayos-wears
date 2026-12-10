import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowLeft, MapPin, Truck } from 'lucide-react'
import { Photo } from '@/components/Photo'
import { OrderTimeline, StatusBadge } from '@/components/OrderParts'
import { getOwnOrder } from '@/lib/orders'
import { formatDate, formatNaira } from '@/lib/format'
import { seo } from '@/lib/seo'
import { useStore } from '@/lib/store'
import type { Order } from '@/data/fixtures'
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase'

export const Route = createFileRoute('/shop/order/$reference')({
  head: ({ params }) => seo({ title: `Order ${params.reference}`, description: 'Track your AYO’S WEARS order.', path: `/shop/order/${params.reference}`, noindex: true }),
  component: OrderDetail,
})

function OrderDetail() {
  const { reference } = Route.useParams()
  const { customer } = useStore()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [proofBusy, setProofBusy] = useState(false)
  const [proofMessage, setProofMessage] = useState('')

  useEffect(() => {
    let active = true
    getOwnOrder(reference, customer).then((result) => {
      if (!active) return
      setOrder(result.order)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [reference, customer])

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center" role="status" aria-label="Loading order">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-[var(--accent)]" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="glass mx-auto max-w-lg p-8 text-center">
        <h1 className="display text-3xl">Order unavailable</h1>
        <p className="mt-2 text-sm text-muted">{error || 'This order could not be found.'}</p>
        <Link to="/shop/orders" className="btn btn-primary mt-6"><ArrowLeft size={16} /> Back to orders</Link>
      </div>
    )
  }

  async function submitProof(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProofBusy(true)
    setProofMessage('')
    if (!isSupabaseConfigured) {
      setProofBusy(false)
      setProofMessage('Payment proof upload requires a configured Supabase project.')
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) {
      setProofBusy(false)
      setProofMessage('Payment proof upload is unavailable.')
      return
    }
    const { data: sessionData } = await supabase.auth.getSession()
    const user = sessionData.session?.user
    if (!user) {
      setProofBusy(false)
      setProofMessage('Please sign in again.')
      return
    }
    const form = new FormData(event.currentTarget)
    const file = form.get('proof')
    if (!(file instanceof File) || file.size === 0) {
      setProofBusy(false)
      setProofMessage('Choose a payment proof image or PDF.')
      return
    }
    if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      setProofBusy(false)
      setProofMessage('Upload a JPEG, PNG, WebP or PDF smaller than 5 MB.')
      return
    }

    const { data: orderRow } = await supabase.from('orders').select('id').eq('reference', reference).eq('customer_id', user.id).maybeSingle()
    if (!orderRow) {
      setProofBusy(false)
      setProofMessage('This order could not be found.')
      return
    }
    const { data: payment } = await supabase.from('payments').select('id,status').eq('order_id', orderRow.id).maybeSingle()
    if (!payment) {
      setProofBusy(false)
      setProofMessage('No manual payment record is available for this order.')
      return
    }
    if (payment.status === 'paid') {
      setProofBusy(false)
      setProofMessage('This payment has already been verified.')
      return
    }

    const extension = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin'
    const path = `${user.id}/${payment.id}/${Date.now()}.${extension}`
    const uploaded = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type, upsert: false })
    if (uploaded.error) {
      setProofBusy(false)
      setProofMessage(uploaded.error.message)
      return
    }
    const submitted = await supabase.from('payment_proofs').insert({
      payment_id: payment.id,
      customer_id: user.id,
      path,
      mime_type: file.type,
      file_size: file.size,
      status: 'submitted',
      submitted_note: String(form.get('note') ?? '').trim(),
    }).select('id').single()
    if (submitted.error) {
      setProofBusy(false)
      setProofMessage(submitted.error.message)
      return
    }
    const response = await fetch('/api/submit-payment-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionData.session?.access_token}` },
      body: JSON.stringify({ paymentId: payment.id, proofId: submitted.data.id }),
    })
    if (!response.ok) {
      setProofBusy(false)
      setProofMessage('Proof was uploaded but the payment status could not be updated. Contact the store administrator.')
      return
    }
    setProofBusy(false)
    setProofMessage('Payment proof submitted. An administrator will verify it.')
  }

  return (
    <div>
      <Link to="/shop/orders" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-muted transition hover:text-ink">
        <ArrowLeft size={16} /> My orders
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Order details</p>
          <h1 className="display mt-2 text-4xl sm:text-5xl">{order.reference}</h1>
          <p className="mt-2 text-sm text-muted">Placed {formatDate(order.createdAt, true)}</p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      <section className="glass mt-6 p-5 sm:p-7">
        <p className="eyebrow">Tracking</p>
        <div className="mt-5"><OrderTimeline status={order.status} /></div>
        {order.delivery.tracking && (
          <p className="mt-5 flex items-center gap-2 text-sm"><Truck size={16} className="text-accent" /> Tracking: <strong>{order.delivery.tracking}</strong></p>
        )}
      </section>

      <section className="glass mt-6 p-5 sm:p-7">
        <p className="eyebrow">Manual payment proof</p>
        <p className="mt-2 text-sm text-muted">Upload a clear screenshot or PDF after completing the bank transfer.</p>
        <form onSubmit={submitProof} className="mt-4 grid gap-3 sm:grid-cols-[1fr_18rem_auto]" noValidate>
          <input name="proof" type="file" accept="image/*,application/pdf" className="field" aria-label="Payment proof file" required />
          <input name="note" className="field" placeholder="Optional transfer note" aria-label="Payment proof note" />
          <button type="submit" className="btn btn-primary" disabled={proofBusy}>{proofBusy ? 'Uploading…' : 'Submit proof'}</button>
        </form>
        {proofMessage && <p role="status" className="mt-3 text-sm">{proofMessage}</p>}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="glass p-5 sm:p-6">
          <p className="eyebrow">Items</p>
          <div className="mt-4 space-y-4">
            {order.items.map((item) => (
              <div key={`${item.productId}-${item.size ?? ''}`} className="flex gap-3">
                <span className="glass h-20 w-16 shrink-0 overflow-hidden rounded-xl p-1">
                  <Photo src={item.image} alt={item.name} widths={[128]} sizes="64px" ratio={4 / 5} position="top" className="rounded-lg" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{item.name}</p>
                  <p className="mt-1 text-xs text-muted">{item.size ? `Size: ${item.size} · ` : ''}Qty: {item.quantity}</p>
                  <p className="mt-2 text-sm font-bold">{formatNaira(item.price * item.quantity)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="glass p-5 sm:p-6">
            <p className="eyebrow">Delivery</p>
            <p className="mt-3 flex gap-2 text-sm"><MapPin size={16} className="mt-0.5 shrink-0 text-accent" /><span>{order.delivery.address}<br />{order.delivery.city}, {order.delivery.state}</span></p>
            {order.delivery.instructions && <p className="mt-3 text-xs text-muted">{order.delivery.instructions}</p>}
          </section>
          <section className="glass p-5 sm:p-6">
            <p className="eyebrow">Payment summary</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd>{formatNaira(order.subtotal)}</dd></div>
              <div className="flex justify-between text-muted"><dt>Delivery</dt><dd>{formatNaira(order.deliveryFee)}</dd></div>
              <div className="hairline my-3" />
              <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatNaira(order.total)}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  )
}
