import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { getProduct, sampleNotifications, storeSettings, type Notification, type Product } from '@/data/fixtures'

export interface CartLine {
  key: string
  productId: string
  quantity: number
  size?: string
  style?: string
}

export interface Customer {
  name: string
  email: string
  phone: string
  address: string
  city: string
  state: string
}

interface PersistedState {
  cart: CartLine[]
  wishlist: string[]
  customer: Customer | null
  readNotifications: string[]
}

const STORAGE_KEY = 'ayos-store-v1'
const EMPTY: PersistedState = { cart: [], wishlist: [], customer: null, readNotifications: [] }

type Toast = { id: number; message: string; tone: 'success' | 'info' | 'error' }

interface StoreValue extends PersistedState {
  hydrated: boolean
  cartCount: number
  cartLines: Array<CartLine & { product: Product; lineTotal: number }>
  subtotal: number
  deliveryFee: number
  total: number
  notifications: Array<Notification & { read: boolean }>
  unreadCount: number
  addToCart: (productId: string, opts?: { size?: string; style?: string; quantity?: number }) => void
  setQuantity: (key: string, quantity: number) => void
  removeLine: (key: string) => void
  clearCart: () => void
  toggleWishlist: (productId: string) => void
  signIn: (customer: Partial<Customer> & { email: string }) => void
  updateCustomer: (patch: Partial<Customer>) => void
  signOut: () => void
  markAllRead: () => void
  toasts: Toast[]
  notify: (message: string, tone?: Toast['tone']) => void
}

const StoreContext = createContext<StoreValue | null>(null)

const lineKey = (productId: string, size?: string, style?: string) => [productId, size ?? '', style ?? ''].join('|')

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(EMPTY)
  const [hydrated, setHydrated] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const toastId = useRef(0)

  // Load the saved cart after mount (browser storage is unavailable during SSR).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setState({ ...EMPTY, ...JSON.parse(raw) })
    } catch {
      /* corrupted storage — start fresh */
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storage full or blocked */
    }
  }, [state, hydrated])

  const notify = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const addToCart: StoreValue['addToCart'] = useCallback((productId, opts = {}) => {
    const key = lineKey(productId, opts.size, opts.style)
    setState((s) => {
      const existing = s.cart.find((l) => l.key === key)
      const cart = existing
        ? s.cart.map((l) => (l.key === key ? { ...l, quantity: Math.min(l.quantity + (opts.quantity ?? 1), 20) } : l))
        : [...s.cart, { key, productId, quantity: opts.quantity ?? 1, size: opts.size, style: opts.style }]
      return { ...s, cart }
    })
  }, [])

  const setQuantity = useCallback((key: string, quantity: number) => {
    setState((s) => ({
      ...s,
      cart: quantity <= 0 ? s.cart.filter((l) => l.key !== key) : s.cart.map((l) => (l.key === key ? { ...l, quantity: Math.min(quantity, 20) } : l)),
    }))
  }, [])

  const removeLine = useCallback((key: string) => setState((s) => ({ ...s, cart: s.cart.filter((l) => l.key !== key) })), [])
  const clearCart = useCallback(() => setState((s) => ({ ...s, cart: [] })), [])

  const toggleWishlist = useCallback((productId: string) => {
    setState((s) => ({
      ...s,
      wishlist: s.wishlist.includes(productId) ? s.wishlist.filter((id) => id !== productId) : [...s.wishlist, productId],
    }))
  }, [])

  const signIn: StoreValue['signIn'] = useCallback((c) => {
    setState((s) => ({
      ...s,
      customer: {
        name: c.name || s.customer?.name || c.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
        email: c.email,
        phone: c.phone ?? s.customer?.phone ?? '',
        address: s.customer?.address ?? '',
        city: s.customer?.city ?? '',
        state: s.customer?.state ?? '',
      },
    }))
  }, [])

  const updateCustomer = useCallback((patch: Partial<Customer>) => {
    setState((s) => (s.customer ? { ...s, customer: { ...s.customer, ...patch } } : s))
  }, [])

  const signOut = useCallback(() => setState((s) => ({ ...s, customer: null })), [])
  const markAllRead = useCallback(() => setState((s) => ({ ...s, readNotifications: sampleNotifications.map((n) => n.id) })), [])

  const value = useMemo<StoreValue>(() => {
    const cartLines = state.cart.flatMap((l) => {
      const product = getProduct(l.productId)
      return product ? [{ ...l, product, lineTotal: product.price * l.quantity }] : []
    })
    const subtotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0)
    const deliveryFee = cartLines.length ? storeSettings.deliveryFee : 0
    const notifications = sampleNotifications.map((n) => ({ ...n, read: n.read || state.readNotifications.includes(n.id) }))
    return {
      ...state,
      hydrated,
      cartLines,
      cartCount: cartLines.reduce((n, l) => n + l.quantity, 0),
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      notifications,
      unreadCount: notifications.filter((n) => !n.read).length,
      addToCart,
      setQuantity,
      removeLine,
      clearCart,
      toggleWishlist,
      signIn,
      updateCustomer,
      signOut,
      markAllRead,
      toasts,
      notify,
    }
  }, [state, hydrated, toasts, addToCart, setQuantity, removeLine, clearCart, toggleWishlist, signIn, updateCustomer, signOut, markAllRead, notify])

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 sm:bottom-8">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`glass glass-strong animate-pop pointer-events-auto rounded-full px-5 py-3 text-sm font-semibold ${t.tone === 'error' ? 'text-red-400' : ''}`}
          >
            {t.tone === 'success' ? '✓ ' : ''}
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  )
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
