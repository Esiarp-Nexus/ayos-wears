import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { categories } from '@/data/fixtures'
import { seo } from '@/lib/seo'
import { getSupabaseClient, isPreviewMode, isSupabaseConfigured } from '@/lib/supabase'

export const Route = createFileRoute('/admin/categories')({
  head: () => seo({ title: 'Category Management', description: 'Manage AYO’S WEARS categories.', path: '/admin/categories', noindex: true }),
  component: AdminCategories,
})

function AdminCategories() {
  const [items, setItems] = useState(isPreviewMode ? categories : [])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(isSupabaseConfigured)
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    if (!supabase) return
    supabase
      .from('categories')
      .select('id, slug, name, collection, image, blurb')
      .order('name')
      .then(({ data, error: loadError }) => {
        if (loadError) {
          setError(loadError.message)
          setLoading(false)
          return
        }
        if (!data) {
          setLoading(false)
          return
        }
        setItems(data.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          collection: row.collection as 'men' | 'women',
          image: row.image || '/img/hero.png',
          blurb: row.blurb || '',
        })))
        setLoading(false)
      })
  }, [])

  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete ${name}?`)) return
    if (!isSupabaseConfigured) {
      setItems((current) => current.filter((item) => item.id !== id))
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { error: deleteError } = await supabase.from('categories').delete().eq('id', id)
    if (deleteError) return setError(deleteError.message)
    setItems((current) => current.filter((item) => item.id !== id))
  }

  async function addCategory() {
    const name = window.prompt('Category name:')
    if (!name?.trim()) return
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const collection = window.prompt("Collection: enter 'men' or 'women'", 'men')?.toLowerCase()
    if (collection !== 'men' && collection !== 'women') return
    if (!isSupabaseConfigured) {
      setItems((current) => [...current, { id: crypto.randomUUID(), slug, name: name.trim(), collection, image: '/img/hero.png', blurb: '' }])
      return
    }
    const supabase = getSupabaseClient()
    if (!supabase) return setError('Supabase is unavailable.')
    const { data, error: insertError } = await supabase.from('categories').insert({ name: name.trim(), slug, collection }).select('id').single()
    if (insertError) return setError(insertError.message)
    if (data) setItems((current) => [...current, { id: data.id, slug, name: name.trim(), collection, image: '/img/hero.png', blurb: '' }])
  }

  return (
    <div>
      <header className="flex items-end justify-between"><div><p className="eyebrow">Catalogue</p><h1 className="display mt-2 text-5xl">Categories</h1></div><button type="button" className="btn btn-primary" onClick={addCategory}><Plus size={16} /> Add category</button></header>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-400">{error}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((category) => (
          <article key={category.id} className="glass flex items-center justify-between p-4"><div><p className="font-bold">{category.name}</p><p className="mt-1 text-xs text-muted">{category.collection} · {category.slug}</p></div><button type="button" className="icon-btn !h-10 !w-10 text-rose-400" aria-label={`Delete ${category.name}`} onClick={() => remove(category.id, category.name)}><Trash2 size={16} /></button></article>
        ))}
        {loading && <p role="status" className="col-span-full py-10 text-center text-sm text-muted">Loading categories…</p>}
        {!loading && !items.length && <p className="col-span-full py-10 text-center text-sm text-muted">No categories yet.</p>}
      </div>
    </div>
  )
}
