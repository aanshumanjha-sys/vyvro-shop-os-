import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './products.css'
import Orders from './Orders.jsx'

const bucket = () => supabase.storage.from('product-images')
const pathOf = (url) => url?.split('/product-images/')[1]

// Photo ko phone mein hi chhota karo (lagbhag 100 KB)
async function shrink(file) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  let blob
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality))
    if (blob.size <= 120000) break
  }
  return blob
}

export default function Products({ storeId, withOrders = true }) {
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formNo, setFormNo] = useState(0)
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')

  const fail = (text) => setMessage({ bad: true, text })
  const costOf = (p) => [p?.product_costs].flat()[0]?.cost ?? ''

  async function load() {
    const { data, error } = await supabase.from('products').select('*, product_costs(cost)')
      .eq('store_id', storeId).order('created_at', { ascending: false })
    if (error) fail(error.message)
    else setItems(data)
  }
  useEffect(() => { load() }, [storeId])

  async function save(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const row = {
      name: f.get('name').trim(),
      price: Number(f.get('price')),
      mrp: f.get('mrp') ? Number(f.get('mrp')) : null,
      stock: Number(f.get('stock')),
      category: f.get('category').trim(),
      description: f.get('description').trim(),
      is_active: f.has('is_active'),
    }
    if (row.mrp !== null && row.mrp < row.price) return fail('Purana daam, bechne ke daam se kam nahi ho sakta')
    setBusy(true)
    setMessage(null)
    let newPath
    try {
      const file = f.get('photo')
      if (file?.size) {
        const path = `${storeId}/${crypto.randomUUID()}.jpg`
        const { error } = await bucket().upload(path, await shrink(file), { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw error
        newPath = path
        row.image_url = bucket().getPublicUrl(path).data.publicUrl
      }
      const query = editing
        ? supabase.from('products').update(row).eq('id', editing.id)
        : supabase.from('products').insert({ ...row, store_id: storeId })
      const { data, error } = await query.select().single()
      if (error) throw error
      if (newPath && editing?.image_url) await bucket().remove([pathOf(editing.image_url)])
      newPath = null

      const cost = f.get('cost')
      const result = cost !== ''
        ? await supabase.from('product_costs').upsert({ product_id: data.id, store_id: storeId, cost: Number(cost) })
        : await supabase.from('product_costs').delete().eq('product_id', data.id)
      setMessage(result.error
        ? { bad: true, text: 'Product save hua, kharid daam nahi: ' + result.error.message }
        : { bad: false, text: 'Product save ho gaya' })
      setEditing(null)
      setAdding(false)
      setFormNo((n) => n + 1)
      await load()
    } catch (err) {
      if (newPath) await bucket().remove([newPath])
      fail('Save nahi hua: ' + err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(p) {
    const { data, error } = await supabase.from('products').delete().eq('id', p.id).select()
    if (error || !data.length) return fail(error?.message ?? 'Delete nahi hua')
    if (p.image_url) await bucket().remove([pathOf(p.image_url)])
    if (editing?.id === p.id) setEditing(null)
    setMessage({ bad: false, text: 'Product hata diya' })
    load()
  }

  const v = editing ?? {}
  return (
    <>
    {withOrders && <Orders storeId={storeId} />}
    <div className="card">
      {!(adding || editing) && <button onClick={() => { setAdding(true); setMessage(null) }}>+ Naya product</button>}
      {!(adding || editing) && message && <p className={message.bad ? 'error' : 'ok'}>{message.text}</p>}
      {(adding || editing) && <form key={editing?.id ?? formNo} onSubmit={save}>
        <h2>{editing ? 'Product badlein' : 'Naya product'}</h2>
        <label>Naam<input name="name" required minLength={2} maxLength={120} defaultValue={v.name} /></label>
        <label>Photo<input name="photo" type="file" accept="image/*" /></label>
        <label>Bechne ka daam (₹)<input name="price" type="number" min="0" step="0.01" required defaultValue={v.price} /></label>
        <label>Purana daam / MRP (discount dikhane ke liye)<input name="mrp" type="number" min="0" step="0.01" defaultValue={v.mrp ?? ''} /></label>
        <label>Stock<input name="stock" type="number" min="0" step="1" required defaultValue={v.stock ?? 1} /></label>
        <label>Category<input name="category" defaultValue={v.category} /></label>
        <label>Jaankari<textarea name="description" rows="3" defaultValue={v.description} /></label>
        <label>Kharid daam (sirf aapko dikhega)<input name="cost" type="number" min="0" step="0.01" defaultValue={costOf(editing)} /></label>
        <label className="check"><input name="is_active" type="checkbox" defaultChecked={v.is_active ?? true} />Dukaan par dikhayein</label>
        {message && <p className={message.bad ? 'error' : 'ok'}>{message.text}</p>}
        <button disabled={busy}>{busy ? 'Save ho raha hai...' : 'Save product'}</button>
        <button type="button" className="secondary" onClick={() => { setEditing(null); setAdding(false) }}>Cancel</button>
      </form>}
      <h3>Saare products {items && `(${items.length})`}</h3>
      <input type="search" placeholder="Product dhoondein" value={search} onChange={(e) => setSearch(e.target.value)} />
      {items?.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase())).map((p) => <ProductRow key={p.id} p={p} busy={busy}
        onEdit={() => { setEditing(p); setMessage(null); scrollTo(0, 0) }}
        onRemove={() => remove(p)} />)}
    </div>
    </>
  )
}

function ProductRow({ p, busy, onEdit, onRemove }) {
  const [sure, setSure] = useState(false)
  return (
    <div className="row">
      {p.image_url && <img src={p.image_url} alt="" loading="lazy" />}
      <span>{p.name}<br /><small>₹{p.price}, stock {p.stock}{!p.is_active && ', chhupa hua'}</small></span>
      <button className="secondary" disabled={busy} onClick={onEdit}>Edit</button>
      <button className="secondary" disabled={busy} onClick={() => (sure ? onRemove() : setSure(true))}>{sure ? 'Pakka?' : 'Hatao'}</button>
    </div>
  )
}
