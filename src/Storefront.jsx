import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './products.css'

// wa.me ko country code chahiye; 10 ank ka number ho to 91 jodo
function waLink(number) {
  const digits = number.replace(/\D/g, '')
  return digits.length >= 10 ? `https://wa.me/${digits.length === 10 ? '91' + digits : digits}` : null
}

export default function Storefront({ slug }) {
  const [store, setStore] = useState(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('stores').select('*').eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(({ data, error }) => (error ? setError(error.message) : setStore(data)))
  }, [slug])

  if (error) return <main><p className="error">{error}</p></main>
  if (store === undefined) return <main><p>Loading...</p></main>
  if (!store) return <main><h1>Dukaan nahi mili</h1></main>

  const link = waLink(store.whatsapp)
  return (
    <main>
      <div className="hero" style={{ background: store.brand_color }}>
        <h1>{store.name}</h1>
        {store.tagline && <p>{store.tagline}</p>}
      </div>
      <ProductList storeId={store.id} whatsapp={link} />
      {store.address && <p>{store.address}</p>}
      {store.phone && <p>Phone: <a href={`tel:${store.phone}`}>{store.phone}</a></p>}
      {link && <a className="button" href={link}>WhatsApp par baat karein</a>}
    </main>
  )
}

const PAGE = 20

function ProductList({ storeId, whatsapp }) {
  const [items, setItems] = useState([])
  const [state, setState] = useState('loading')
  const [more, setMore] = useState(false)

  async function load(from) {
    setState('loading')
    const { data, error } = await supabase.from('products')
      .select('id,name,description,price,mrp,stock,image_url')
      .eq('store_id', storeId).eq('is_active', true)
      .order('created_at', { ascending: false }).order('id')
      .range(from, from + PAGE - 1)
    if (error) return setState('error')
    setItems((old) => (from === 0 ? data : [...old, ...data]))
    setMore(data.length === PAGE)
    setState('ready')
  }
  useEffect(() => { load(0) }, [storeId])

  return (
    <>
      {state === 'ready' && items.length === 0 && <p>Products jald aa rahe hain.</p>}
      <div className="grid">
        {items.map((p) => (
          <article className="item" key={p.id}>
            {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <div className="nophoto">Photo nahi</div>}
            <h3>{p.name}</h3>
            <p><strong>₹{p.price}</strong> {p.mrp > p.price && <><s>₹{p.mrp}</s> <span className="off">{Math.round((1 - p.price / p.mrp) * 100)}% off</span></>}</p>
            {p.description && <small>{p.description}</small>}
            {p.stock === 0 && <span className="badge">Stock khatam</span>}
            {whatsapp && p.stock > 0 && <a href={`${whatsapp}?text=${encodeURIComponent(`Mujhe yeh chahiye: ${p.name} (₹${p.price})`)}`}>WhatsApp par poochein</a>}
          </article>
        ))}
      </div>
      {state === 'loading' && <p>Loading...</p>}
      {state === 'error' && <p className="error">Products load nahi hue. Page dobara kholein.</p>}
      {state === 'ready' && more && <button onClick={() => load(items.length)}>Aur dikhayein</button>}
    </>
  )
}
