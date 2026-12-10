import { createFileRoute, Link } from '@tanstack/react-router'
import { CircleCheck, MessageCircle, Upload } from 'lucide-react'
import { seo } from '@/lib/seo'
import { measurementMessage, whatsappLink } from '@/lib/whatsapp'
import { useStore } from '@/lib/store'
import { getOwnOrder } from '@/lib/orders'
import { useEffect, useState } from 'react'

type DeliveryStatus = 'sent' | 'not_configured' | 'failed'
type CheckoutSuccessSearch = { ref?: string; paymentRef?: string; emailStatus?: DeliveryStatus; whatsappStatus?: DeliveryStatus }

export const Route = createFileRoute('/shop/checkout-success')({
  validateSearch: (search: Record<string, unknown>): CheckoutSuccessSearch => ({
    ref: typeof search.ref === 'string' ? search.ref : undefined,
    paymentRef: typeof search.paymentRef === 'string' ? search.paymentRef : undefined,
    emailStatus: search.emailStatus === 'sent' || search.emailStatus === 'failed' || search.emailStatus === 'not_configured' ? search.emailStatus : undefined,
    whatsappStatus: search.whatsappStatus === 'sent' || search.whatsappStatus === 'failed' || search.whatsappStatus === 'not_configured' ? search.whatsappStatus : undefined,
  }),
  head: () => seo({ title: 'Order Submitted', description: 'Your manual bank-transfer order has been submitted.', path: '/shop/checkout-success', noindex: true }),
  component: CheckoutSuccess,
})

function CheckoutSuccess() {
  const { ref, paymentRef, emailStatus, whatsappStatus } = Route.useSearch()
  const { customer, storeSettings } = useStore()
  const [items, setItems] = useState<string[]>([])
  useEffect(() => {
    if (!ref) return
    getOwnOrder(ref, customer).then((result) => {
      if (result.order) setItems(result.order.items.map((item) => item.name))
    })
  }, [ref, customer])
  const reference = ref || ''
  const message = measurementMessage({
    customerName: customer?.name || 'Customer',
    orderRef: reference,
    items: items.length ? items : ['Order details available in My Orders'],
  })
  const whatsapp = storeSettings.whatsappNumber ? whatsappLink(storeSettings.whatsappNumber, message) : ''

  if (!reference) {
    return <div className="glass mx-auto max-w-xl p-8 text-center"><h1 className="display text-3xl">No order reference</h1><p className="mt-2 text-sm text-muted">Submit an order through checkout to see its confirmation.</p><Link to="/shop/cart" className="btn btn-primary mt-6">Back to cart</Link></div>
  }

  return (
    <div className="mx-auto max-w-xl text-center">
      <div className="glass animate-rise p-7 sm:p-10">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-400/15 text-emerald-400"><CircleCheck size={30} /></span>
        <p className="eyebrow mt-5">Order submitted</p>
        <h1 className="display mt-2 text-4xl">Reference {reference}</h1>
        {paymentRef && <p className="mt-2 text-sm text-muted">Payment reference: <strong className="text-ink">{paymentRef}</strong></p>}
        <p className="mt-3 text-sm leading-6 text-muted">Transfer the exact total shown at checkout only after bank details are confirmed. Then submit proof for administrator verification.</p>
        <div className="mt-4 space-y-1 text-left text-xs text-muted">
          <p>Email notification: {deliveryLabel(emailStatus)}</p>
          <p>WhatsApp notification: {deliveryLabel(whatsappStatus)}</p>
        </div>
        <div className="mt-6 grid gap-3">
          <Link to="/shop/orders" className="btn btn-primary"><Upload size={17} /> View orders & payment status</Link>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="btn btn-glass"><MessageCircle size={17} /> Send measurements on WhatsApp</a>}
        </div>
      </div>
    </div>
  )
}

function deliveryLabel(status?: DeliveryStatus) {
  if (status === 'sent') return 'Sent'
  if (status === 'failed') return 'Could not be sent; contact the store if needed'
  return 'Not configured'
}
