import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { Photo } from '@/components/Photo'
import { products, type Product } from '@/data/fixtures'
import { formatNaira } from '@/lib/format'
import { seo } from '@/lib/seo'
import { getSupabaseClient, isPreviewMode, isSupabaseConfigured } from '@/lib/supabase'

export const Route = createFileRoute('/admin/products')({
  head: () => seo({ title: 'Product Management', description: 'Manage AYO’S WEARS products.', path: '/admin/products', noindex: true }),
  component: AdminProducts,
})

function AdminProducts() {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<Product[]>(isPreviewMode ? products : [])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    if (!supabase) return
    supabase
      .from('products')
      .select('id, slug, name, category_id, price, description, details, sizes, styles, available, featured, new_arrival, popular, created_at, product_images(path)')
      .order('created_at', { ascending: false })
      .then(({ data, error: loadError }) => {
        if (loadError) {
          setError(loadError.message)
          setLoading(false)
          return
        }
        if (!data) return
        setItems(data.map((row) => {
          const images = (row.product_images as Array<{ path: string; sort_order?: number }> | null) || []
          return {
          id: row.id,
          slug: row.slug,
          name: row.name,
          categoryId: row.category_id || '',
          price: row.price,
          images: images
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
            .map((image) => supabase.storage.from('product-images').getPublicUrl(image.path).data.publicUrl),
          description: row.description || '',
          details: row.details || [],
          sizes: row.sizes || [],
          styles: row.styles || [],
          available: row.available,
          featured: row.featured,
          newArrival: row.new_arrival,
          popular: row.popular,
          createdAt: row.created_at,
        }}))
        setLoading(false)
      })
  }, [])
  const filtered = useMemo(() => items.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()) || item.slug.includes(query.toLowerCase())), [items, query])

  async function deleteProduct(id: string, name: string) {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return
    if (!isSupabaseConfigured) {
      setItems((current) => current.filter((item) => item.id !== id))
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { data: imageRows, error: imageLoadError } = await supabase.from('product_images').select('path').eq('product_id', id)
    if (imageLoadError) return setError(imageLoadError.message)
    const paths = (imageRows || []).map((image) => image.path)
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from('product-images').remove(paths)
      if (storageError) return setError(storageError.message)
    }
    const { error: deleteError } = await supabase.from('products').delete().eq('id', id)
    if (deleteError) return setError(deleteError.message)
    setItems((current) => current.filter((item) => item.id !== id))
  }

  async function addProduct() {
    const name = window.prompt('Product name:')
    if (!name?.trim()) return
    const price = Number(window.prompt('Price in NGN:', '50000'))
    if (!Number.isSafeInteger(price) || price < 0) return setError('Enter a non-negative whole-number price.')
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!isSupabaseConfigured) {
      setItems((current) => [...current, {
        id: crypto.randomUUID(), slug, name: name.trim(), categoryId: 'c-senator', price,
        images: ['/img/senator-navy.png'], description: '', details: [], sizes: ['S', 'M', 'L', 'XL', 'Custom'],
        styles: [], available: true, featured: false, newArrival: true, popular: false, createdAt: new Date().toISOString(),
      }])
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { data, error: insertError } = await supabase.from('products').insert({ name: name.trim(), slug, price, available: true }).select('id').single()
    if (insertError) return setError(insertError.message)
    if (data) setItems((current) => [...current, {
      id: data.id, slug, name: name.trim(), categoryId: '', price,
      images: ['/img/hero.png'], description: '', details: [], sizes: [], styles: [],
      available: true, featured: false, newArrival: true, popular: false, createdAt: new Date().toISOString(),
    }])
  }

  async function editProduct(productId: string) {
    const product = items.find((item) => item.id === productId)
    if (!product) return
    const name = window.prompt('Product name:', product.name)
    if (!name?.trim()) return
    const price = Number(window.prompt('Price in NGN:', String(product.price)))
    if (!Number.isSafeInteger(price) || price < 0) return setError('Enter a non-negative whole-number price.')
    if (!isSupabaseConfigured) {
      setItems((current) => current.map((item) => item.id === productId ? { ...item, name: name.trim(), price } : item))
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { error: updateError } = await supabase.from('products').update({ name: name.trim(), price }).eq('id', productId)
    if (updateError) return setError(updateError.message)
    setItems((current) => current.map((item) => item.id === productId ? { ...item, name: name.trim(), price } : item))
  }

  async function toggleAvailability(productId: string) {
    const product = items.find((item) => item.id === productId)
    if (!product) return
    const available = !product.available
    if (!isSupabaseConfigured) {
      setItems((current) => current.map((item) => item.id === productId ? { ...item, available } : item))
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { error: updateError } = await supabase.from('products').update({ available, updated_at: new Date().toISOString() }).eq('id', productId)
    if (updateError) return setError(updateError.message)
    setItems((current) => current.map((item) => item.id === productId ? { ...item, available } : item))
  }

  async function uploadImage(productId: string, file: File | null) {
    if (!file) return
    if (file.size > 8 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Upload a JPEG, PNG or WebP image smaller than 8 MB.')
      return
    }
    if (!isSupabaseConfigured) {
      setError('Image upload requires a configured Supabase project.')
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const extension = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg'
    const path = `products/${productId}/${Date.now()}.${extension}`
    const uploaded = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false })
    if (uploaded.error) return setError(uploaded.error.message)
    const { error: insertError } = await supabase.from('product_images').insert({ product_id: productId, path, alt: 'AYO’S WEARS product photograph', sort_order: 0 })
    if (insertError) {
      await supabase.storage.from('product-images').remove([path])
      return setError(insertError.message)
    }
    const imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
    setItems((current) => current.map((item) => item.id === productId ? { ...item, images: [...item.images, imageUrl] } : item))
  }

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Catalogue</p><h1 className="display mt-2 text-5xl">Products</h1></div><button type="button" className="btn btn-primary" onClick={addProduct}><Plus size={16} /> Add product</button></header>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-400">{error}</p>}
      <div className="glass relative mt-6"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input className="field !pl-11" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((product) => (
          <article key={product.id} className="glass overflow-hidden p-2">
            <div className="aspect-[4/5] overflow-hidden rounded-xl"><Photo src={product.images[0]} alt={product.name} widths={[320]} sizes="25vw" ratio={4 / 5} position="top" /></div>
            <div className="p-2"><p className="truncate font-bold">{product.name}</p><p className="mt-1 text-sm text-muted">{formatNaira(product.price)}</p><div className="mt-3 flex items-center justify-between gap-1"><button type="button" className={`text-xs ${product.available ? 'text-emerald-400' : 'text-rose-400'}`} onClick={() => toggleAvailability(product.id)}>{product.available ? 'Available' : 'Unavailable'}</button><div className="flex"><label className="icon-btn cursor-pointer !h-9 !w-9" aria-label={`Upload image for ${product.name}`}><Upload size={15} /><input type="file" accept="image/*" className="sr-only" onChange={(event) => uploadImage(product.id, event.target.files?.[0] || null)} /></label><button type="button" className="icon-btn !h-9 !w-9" aria-label={`Edit ${product.name}`} onClick={() => editProduct(product.id)}><Pencil size={15} /></button><button type="button" className="icon-btn !h-9 !w-9 text-rose-400" aria-label={`Delete ${product.name}`} onClick={() => deleteProduct(product.id, product.name)}><Trash2 size={15} /></button></div></div></div>
          </article>
        ))}
        {loading && <p role="status" className="col-span-full py-10 text-center text-sm text-muted">Loading products…</p>}
        {!loading && !filtered.length && <p className="col-span-full py-10 text-center text-sm text-muted">No products match your search.</p>}
      </div>
    </div>
  )
}
