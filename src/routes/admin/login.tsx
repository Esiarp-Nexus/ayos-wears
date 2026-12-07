import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { AuthShell, Field } from '@/components/AuthShell'
import { seo } from '@/lib/seo'

export const Route = createFileRoute('/admin/login')({
  head: () => seo({ title: 'Administrator Login', description: "Secure administrator access for AYO'S WEARS.", path: '/admin/login', noindex: true }),
  component: AdminLogin,
})

function AdminLogin() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!String(f.get('email')).includes('@')) return setError('Enter the administrator email address.')
    if (String(f.get('password')).length < 8) return setError('Enter the administrator password.')
    setBusy(true)
    navigate({ to: '/admin' })
  }

  return (
    <AuthShell image="/img/traditional-men.png" imageAlt="Man in a midnight aso-oke buba and sokoto" quote="Run the house with quiet authority.">
      <div className="glass glass-strong animate-rise p-6 sm:p-8">
        <span className="btn-primary grid h-12 w-12 place-items-center rounded-2xl">
          <ShieldCheck size={22} />
        </span>
        <p className="eyebrow mt-5">Administrator</p>
        <h1 className="display mt-2 text-4xl">Control centre</h1>
        <p className="mt-2 text-sm text-muted">Restricted to the single authorised AYO&rsquo;S WEARS administrator. There is no public registration.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <Field label="Administrator email" id="email" type="email" autoComplete="username" placeholder="admin@ayoswears.com" />
          <Field label="Password" id="password" type="password" autoComplete="current-password" placeholder="••••••••" />
          {error && (
            <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
              {error}
            </p>
          )}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <KeyRound size={16} />} Sign in securely
          </button>
        </form>
      </div>
      <p className="mt-4 px-2 text-center text-xs text-muted">Preview build — administrator credentials are verified once secure accounts go live.</p>
    </AuthShell>
  )
}
