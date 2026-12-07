import { img } from '@/lib/format'

/** Responsive, CDN-optimised photograph. `ratio` is width/height of the rendered crop. */
export function Photo({
  src,
  alt,
  widths = [320, 480, 720],
  sizes = '(min-width: 1024px) 25vw, 50vw',
  ratio = 3 / 4,
  position,
  className = '',
  priority = false,
}: {
  src: string
  alt: string
  widths?: number[]
  sizes?: string
  ratio?: number
  position?: 'top' | 'bottom' | 'center'
  className?: string
  priority?: boolean
}) {
  const set = widths
    .map((w) => `${img(src, { w, h: Math.round(w / ratio), fit: 'cover', position })} ${w}w`)
    .join(', ')
  const base = widths[widths.length - 1]
  return (
    <img
      src={img(src, { w: base, h: Math.round(base / ratio), fit: 'cover', position })}
      srcSet={set}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      className={`h-full w-full object-cover ${className}`}
    />
  )
}
