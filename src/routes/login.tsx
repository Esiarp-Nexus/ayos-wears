import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react'
import { AuthShell, Field } from '@/components/AuthShell'
import { useStore } from '@/lib/store'
import { seo } from '@/lib/seo'

type Mode = 'signin' | 'register' | 'forgot'

export const Route = createFileRoute('/login')({
  head: () =>
    seo({
      title: 'Customer Login',
      description: "Sign in or create your AYO'S WEARS account to shop bespoke Nigerian fashion, checkout securely and track your orders.",
      path: '/login',
    }),
  component: CustomerAuth,
})

function CustomerAuth() {
  const [mode, setMode] = useState<Mode>('signin')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const { signIn, notify } = useStore()
  const navigate = useNavigate()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email') ?? '').trim()
    const password = String(f.get('password') ?? '')
    if (mode === 'forgot') {
      if (!email) return setError('Enter the email address on your account.')
      setSent(true)
      return
    }
    if (password.length < 8) return setError('Passwords are at least 8 characters.')
    if (mode === 'register') {
      const name = String(f.get('name') ?? '').trim()
      const phone = String(f.get('phone') ?? '').trim()
      if (name.length < 2) return setError('Please enter your full name.')
      if (!/^\+?[\d\s-]{10,16}$/.test(phone)) return setError('Enter a valid phone number, e.g. +234 803 123 4567.')
      setBusy(true)
      signIn({ name, email, phone })
      notify(`Welcome to AYO'S WEARS, ${name.split(' ')[0]}`)
    } else {
      setBusy(true)
      signIn({ email })
      notify('Signed in')
    }
    navigate({ to: '/shop' })
  }

  const titles: Record<Mode, [string, string]> = {
    signin: ['Welcome back', 'Sign in to continue to your boutique.'],
    register: ['Create your account', 'Join in seconds — no email verification needed.'],
    forgot: ['Reset your password', "Enter your email and we'll send you a secure reset link."],
  }

  return (
    <AuthShell image="/img/women-iro.png" imageAlt="Woman in a navy lace iro and buba by AYO'S WEARS" quote="Tailored to you, worn with pride.">
      <div className="glass glass-strong animate-rise p-6 sm:p-8">
        {mode !== 'forgot' && (
          <div className="mb-7 grid grid-cols-2 gap-1 rounded-full border border-line p-1" role="tablist" aria-label="Account access">
            {(['signin', 'register'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m)
                  setError('')
                }}
                className="chip justify-center !border-0"
                data-active={mode === m}
              >
                {m === 'signin' ? 'Sign in' : 'Register'}
              </button>
            ))}
          </div>
        )}
        <p className="eyebrow">Customer</p>
        <h1 className="display mt-2 text-4xl">{titles[mode][0]}</h1>
        <p className="mt-2 text-sm text-muted">{titles[mode][1]}</p>

        {sent && mode === 'forgot' ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-2xl border border-line p-4 text-sm">
              Reset emails are sent once secure customer accounts go live. You can preview the new-password screen now.
            </p>
            <Link to="/reset-password" className="btn btn-primary w-full">
              Open reset screen <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'register' && <Field label="Full name" id="name" autoComplete="name" placeholder="Adaeze Okafor" required />}
            <Field label="Email address" id="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            {mode === 'register' && <Field label="Phone number" id="phone" type="tel" autoComplete="tel" placeholder="+234 803 123 4567" required />}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="label">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button type="button" onClick={() => setMode('forgot')} className="mb-1.5 text-xs font-semibold text-accent">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="field pr-12"
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? <Loader2 size={18} className="animate-spin" /> : null}
              {mode === 'signin' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'}
            </button>
            {mode === 'forgot' && (
              <button type="button" onClick={() => setMode('signin')} className="btn btn-glass w-full">
                Back to sign in
              </button>
            )}
          </form>
        )}
      </div>
      <p className="mt-4 px-2 text-center text-xs text-muted">Preview build — your session is kept on this device until secure accounts go live.</p>
    </AuthShell>
  )
}
