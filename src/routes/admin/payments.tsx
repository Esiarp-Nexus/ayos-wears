import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import { seo } from '@/lib/seo'
import { formatNaira } from '@/lib/format'
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase'

export const Route = createFileRoute('/admin/payments')({
  head: () => seo({ title: 'Payment Verification', description: 'Verify manual AYO’S WEARS payments.', path: '/admin/payments', noindex: true }),
  component: AdminPayments,
})

interface PaymentRow {
  id: string
  reference: string
  amount: number
  status: string
  rejection_reason: string | null
  created_at: string
  order_id: string
  payment_proofs?: Array<{ id: string; path: string; status: string; submitted_note: string | null; url?: string }>
}

function AdminPayments() {
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    if (!isSupabaseConfigured) {
      setPayments([])
      setLoading(false)
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) {
      setError('Supabase is unavailable.')
      setLoading(false)
      return
    }
    const { data, error: loadError } = await supabase
      .from('payments')
      .select('id, reference, amount, status, rejection_reason, created_at, order_id, payment_proofs(id, path, status, submitted_note, created_at)')
      .order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    const records = (data || []) as PaymentRow[]
    const withProofs = await Promise.all(records.map(async (payment) => {
      const payment_proofs = await Promise.all((payment.payment_proofs || []).map(async (proof) => {
        const { data: signed, error: signedError } = await supabase.storage.from('payment-proofs').createSignedUrl(proof.path, 120)
        if (signedError) setError(signedError.message)
        return { ...proof, ...(signed?.signedUrl ? { url: signed.signedUrl } : {}) }
      }))
      return { ...payment, payment_proofs }
    }))
    setPayments(withProofs)
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function review(paymentId: string, decision: 'paid' | 'rejected') {
    let reason: string | undefined
    if (decision === 'rejected') {
      reason = window.prompt('Reason for rejecting this payment:') || undefined
      if (!reason?.trim()) return
    } else if (!window.confirm('Verify this manual payment and mark the order paid?')) {
      return
    }
    setBusy(paymentId)
    setError('')
    const supabase = getSupabaseClient()
    if (!supabase) {
      setError('Supabase is unavailable.')
      setBusy('')
      return
    }
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) {
      setError('Please sign in again.')
      setBusy('')
      return
    }
    const response = await fetch('/api/payment-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ paymentId, decision, reason }),
    })
    const result = await response.json().catch(() => ({ message: 'Payment review failed' }))
    if (!response.ok) setError(result.message || 'Payment review failed')
    await load()
    setBusy('')
  }

  return (
    <div>
      <header><p className="eyebrow">Manual payments</p><h1 className="display mt-2 text-5xl">Payment verification</h1></header>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-400">{error}</p>}
      {loading ? (
        <div className="grid min-h-64 place-items-center"><Loader2 className="animate-spin text-accent" /></div>
      ) : payments.length === 0 ? (
        <div className="glass mt-6 px-6 py-14 text-center"><p className="display text-3xl">No submitted payments</p><p className="mt-2 text-sm text-muted">Bank-transfer proofs will appear here.</p></div>
      ) : (
        <div className="mt-6 space-y-3">
          {payments.map((payment) => (
            <article key={payment.id} className="glass flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
              <div><p className="font-bold">{payment.reference}</p><p className="mt-1 text-xs text-muted">{formatNaira(payment.amount)} · {payment.status}</p>{payment.rejection_reason && <p className="mt-1 text-xs text-rose-400">{payment.rejection_reason}</p>}{payment.payment_proofs?.map((proof) => <div key={proof.id} className="mt-2 text-xs"><span className="text-muted">{proof.status}{proof.submitted_note ? ` · ${proof.submitted_note}` : ''}</span>{proof.url && <a className="ml-2 font-semibold text-accent underline" href={proof.url} target="_blank" rel="noreferrer">View proof (expires soon)</a>}</div>)}</div>
              {payment.status === 'pending' || payment.status === 'submitted' ? (
                <div className="flex gap-2">
                  <button type="button" className="btn btn-primary !min-h-10" disabled={busy === payment.id} onClick={() => review(payment.id, 'paid')}><Check size={16} /> Verify</button>
                  <button type="button" className="btn btn-glass !min-h-10 text-rose-400" disabled={busy === payment.id} onClick={() => review(payment.id, 'rejected')}><X size={16} /> Reject</button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
