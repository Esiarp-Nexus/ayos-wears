const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})

export function formatNaira(amount: number) {
  return naira.format(amount)
}

export function formatDate(iso: string, withTime = false) {
  return new Date(iso).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

type ImgOpts = { w: number; h?: number; fit?: 'cover' | 'contain'; position?: 'top' | 'bottom' | 'center'; q?: number }

/** Serve every photograph through the Netlify Image CDN at the size the layout needs. */
export function img(src: string, { w, h, fit, position, q = 78 }: ImgOpts) {
  const params = new URLSearchParams({ url: src, w: String(w), fm: 'webp', q: String(q) })
  if (h) params.set('h', String(h))
  if (fit) params.set('fit', fit)
  if (position) params.set('position', position)
  return `/.netlify/images?${params.toString()}`
}

export function srcSet(src: string, widths: number[], opts: Omit<ImgOpts, 'w'> = {}) {
  return widths.map((w) => `${img(src, { ...opts, w, h: opts.h ? Math.round((opts.h / widths[0]) * w) : undefined })} ${w}w`).join(', ')
}
