import { useEffect, useState } from 'react'
import { supabase } from './supabase'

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
      <p>Products jald aa rahe hain.</p>
      {store.address && <p>{store.address}</p>}
      {store.phone && <p>Phone: <a href={`tel:${store.phone}`}>{store.phone}</a></p>}
      {link && <a className="button" href={link}>WhatsApp par baat karein</a>}
    </main>
  )
}
