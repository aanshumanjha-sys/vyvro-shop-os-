import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import './store.css'
import { Checkout, Track } from './Checkout.jsx'
import logo from './logo.jpg'
import poster1 from './poster1.jpg'
import poster2 from './poster2.jpg'

// Dukaan ka apna logo aur poster (slug ke hisaab se)
const BRANDS = { nextgenstore: { logo, posters: [poster1, poster2], color: '#0f1f45' } }

function waLink(number) {
  const digits = (number || '').replace(/\D/g, '')
  return digits.length >= 10 ? `https://wa.me/${digits.length === 10 ? '91' + digits : digits}` : null
}
const off = (p) => (p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0)

function Price({ p }) {
  return <p className="st-price"><strong>₹{p.price}</strong>{off(p) > 0 && <> <s>₹{p.mrp}</s> <em>{off(p)}% off</em></>}</p>
}

function Card({ p, open }) {
  return (
    <button className="st-card" onClick={() => open(p.id)}>
      <span className="st-photo">
        {p.image_url ? <img src={p.image_url} alt="" loading="lazy" /> : 'Photo nahi'}
        {off(p) > 0 && <i>-{off(p)}%</i>}
      </span>
      <span className="st-name">{p.name}</span>
      <Price p={p} />
      {p.stock === 0 && <span className="st-out">Stock khatam</span>}
    </button>
  )
}

export default function Storefront({ slug }) {
  const [store, setStore] = useState(undefined)
  const [items, setItems] = useState(null)
  const [failed, setFailed] = useState(false)
  const [cat, setCat] = useState('Sab')
  const [slide, setSlide] = useState(0)
  const [openId, setOpenId] = useState(() => location.hash.slice(3))
  const opened = useRef(false)
  const [qty, setQty] = useState(1)
  const [buying, setBuying] = useState(null)
  const [tracking, setTracking] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cart-' + slug)) || {} } catch { return {} }
  })
  const brand = BRANDS[slug]

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase.from('stores').select('*').eq('slug', slug).eq('is_active', true).maybeSingle()
      if (error) return setFailed(true)
      setStore(data)
      if (!data) return
      const res = await supabase.from('products').select('id,name,category,description,price,mrp,stock,image_url')
        .eq('store_id', data.id).eq('is_active', true).order('created_at', { ascending: false }).limit(200)
      if (res.error) return setFailed(true)
      setItems(res.data)
    }
    load()
    const onHash = () => setOpenId(location.hash.slice(3))
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [slug])

  useEffect(() => {
    if (!brand) return
    const timer = setInterval(() => setSlide((n) => (n + 1) % brand.posters.length), 4500)
    return () => clearInterval(timer)
  }, [brand])

  useEffect(() => {
    try { localStorage.setItem('cart-' + slug, JSON.stringify(cart)) } catch {}
  }, [cart, slug])

  if (failed) return <main><p className="error">Dukaan load nahi hui. Page dobara kholein.</p></main>
  if (store === undefined) return <main><p>Loading...</p></main>
  if (!store) return <main><h1>Dukaan nahi mili</h1></main>

  const wa = waLink(store.whatsapp)
  const all = items ?? []
  const cats = ['Sab', ...new Set(all.map((p) => p.category).filter(Boolean))]
  const shown = cat === 'Sab' ? all : all.filter((p) => p.category === cat)
  const deals = [...all].filter((p) => off(p) > 0 && p.stock > 0).sort((a, b) => off(b) - off(a)).slice(0, 6)
  const item = all.find((p) => p.id === openId)
  const related = item ? all.filter((p) => p.id !== item.id && p.category === item.category).slice(0, 6) : []

  // Cart mein sirf id aur ginti rehti hai; daam aur stock hamesha taaza product se
  const lines = Object.entries(cart)
    .map(([id, n]) => ({ item: all.find((p) => p.id === id), qty: n }))
    .filter((l) => l.item && l.item.stock > 0)
    .map((l) => ({ item: l.item, qty: Math.max(1, Math.min(l.qty, l.item.stock, 10)) }))
  const count = lines.reduce((n, l) => n + l.qty, 0)
  const sum = lines.reduce((n, l) => n + l.item.price * l.qty, 0)
  const setLine = (id, n) => setCart((old) => {
    const next = { ...old }
    if (n < 1) delete next[id]
    else next[id] = n
    return next
  })
  function addToCart(p, n) {
    if (!(p.id in cart) && lines.length >= 20) return alert('Cart mein 20 se zyada product nahi aa sakte')
    setLine(p.id, Math.min((cart[p.id] || 0) + n, p.stock, 10))
  }

  const open = (id) => { opened.current = true; location.hash = 'p-' + id }
  const close = () => {
    if (opened.current) { opened.current = false; history.back() }
    else { history.replaceState(null, '', location.pathname); setOpenId('') }
  }

  return (
    <div className="st" style={{ '--brand': brand?.color ?? store.brand_color }}>
      <header className="st-head">
        {brand && <img src={brand.logo} alt="" />}
        <div><h1>{store.name}</h1>{store.tagline && <small>{store.tagline}</small>}</div>
        <button onClick={() => setTracking(true)}>Mera Order</button>
        <button onClick={() => setCartOpen(true)}>Cart{count > 0 && ` (${count})`}</button>
      </header>

      {brand && (
        <div className="st-banner">
          <img src={brand.posters[slide]} alt={store.name + ' poster'} onClick={() => document.getElementById('shop').scrollIntoView({ behavior: 'smooth' })} />
          <div>{brand.posters.map((_, i) => <button key={i} aria-label={'Poster ' + (i + 1)} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} />)}</div>
        </div>
      )}

      {deals.length > 0 && <><h2>Top Discounts</h2><div className="st-strip">{deals.map((p) => <Card key={p.id} p={p} open={open} />)}</div></>}

      <h2 id="shop">Hamara Collection</h2>
      <nav className="st-cats">{cats.map((c) => <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</nav>
      {items === null && <p className="st-note">Loading...</p>}
      {items?.length === 0 && <p className="st-note">Products jald aa rahe hain.</p>}
      <div className="st-grid">{shown.map((p) => <Card key={p.id} p={p} open={open} />)}</div>

      <footer>
        <strong>{store.name}</strong>
        {store.address && <p>{store.address}</p>}
        {store.phone && <p>Phone: <a href={`tel:${store.phone}`}>{store.phone}</a></p>}
      </footer>

      {count > 0 && <button className="st-cartbar" onClick={() => setCartOpen(true)}>Cart dekhein · {count} · ₹{sum}</button>}

      {cartOpen && (
        <div className="st-sheet" role="dialog" aria-modal="true" aria-label="Cart"><div className="st-detail st-form">
          <button className="st-back" onClick={() => setCartOpen(false)}>← Wapas</button>
          <h2>Aapka Cart</h2>
          {lines.length === 0 && <p className="st-note">Cart khali hai.</p>}
          {lines.map(({ item: p, qty: n }) => (
            <div className="st-line" key={p.id}>
              {p.image_url && <img src={p.image_url} alt="" />}
              <div>
                <span className="st-name">{p.name}</span>
                <p className="st-price">₹{p.price} × {n} = <strong>₹{p.price * n}</strong></p>
                <button aria-label="Kam" onClick={() => setLine(p.id, n - 1)}>−</button>
                <strong>{n}</strong>
                <button aria-label="Zyada" disabled={n >= Math.min(p.stock, 10)} onClick={() => setLine(p.id, n + 1)}>+</button>
                <button onClick={() => setLine(p.id, 0)}>Hatayein</button>
              </div>
            </div>
          ))}
          {lines.length > 0 && <>
            <p className="st-note">Saaman ₹{sum}<br />Delivery ₹{Number(store.delivery_charge || 0)}<br /><strong>Total ₹{sum + Number(store.delivery_charge || 0)}</strong></p>
            <button className="st-buy" onClick={() => { setCartOpen(false); setBuying({ lines, fromCart: true }) }}>Order karein</button>
          </>}
        </div></div>
      )}

      {buying && <Checkout store={store} lines={buying.lines} onPlaced={() => buying.fromCart && setCart({})} onClose={() => setBuying(null)} />}
      {tracking && <Track onClose={() => setTracking(false)} />}

      {item && (
        <div className="st-sheet" role="dialog" aria-modal="true" aria-label={item.name}>
          <div className="st-detail" key={item.id}>
            <button className="st-back" onClick={close}>← Wapas</button>
            {item.image_url && <img src={item.image_url} alt={item.name} />}
            <h2>{item.name}</h2>
            <Price p={item} />
            {item.description && <p className="st-note">{item.description}</p>}
            {item.stock === 0 && <p className="st-out">Stock khatam</p>}
            {related.length > 0 && <><h2>Aapko yeh bhi pasand aayega</h2><div className="st-strip">{related.map((p) => <Card key={p.id} p={p} open={(id) => location.replace('#p-' + id)} />)}</div></>}
          </div>
          {count > 0 && <button className="st-back" onClick={() => setCartOpen(true)}>Cart dekhein ({count}) · ₹{sum}</button>}
          {item.stock > 0 && (
            <div className="st-bar">
              <button aria-label="Kam" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <strong>{Math.min(qty, item.stock)}</strong>
              <button aria-label="Zyada" onClick={() => setQty(Math.min(10, item.stock, qty + 1))}>+</button>
              <button onClick={() => addToCart(item, Math.min(qty, item.stock))}>+ Cart</button>
              <button className="st-buy" onClick={() => setBuying({ lines: [{ item, qty: Math.min(qty, item.stock) }] })}>Buy Now · ₹{item.price * Math.min(qty, item.stock)}</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
