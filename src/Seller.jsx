import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Products from './Products.jsx'

const FIELDS = [
  ['name', 'Dukaan ka naam'],
  ['tagline', 'Tagline'],
  ['whatsapp', 'WhatsApp number'],
  ['phone', 'Phone number'],
  ['address', 'Pata'],
  ['brand_color', 'Brand color'],
]

export default function Seller({ userId }) {
  const [stores, setStores] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    supabase.from('store_members').select('stores(*)').eq('user_id', userId)
      .then(({ data, error }) => {
        if (error) setMessage({ bad: true, text: error.message })
        else setStores(data.map((row) => row.stores).filter(Boolean))
      })
  }, [userId])

  async function save(e, id) {
    e.preventDefault()
    const changes = Object.fromEntries(new FormData(e.target))
    const { data, error } = await supabase.from('stores').update(changes).eq('id', id).select()
    if (error) setMessage({ bad: true, text: error.message })
    else if (!data.length) setMessage({ bad: true, text: 'Save nahi hua. Vyvro se contact karein.' })
    else setMessage({ bad: false, text: 'Save ho gaya' })
  }

  async function changePassword(e) {
    e.preventDefault()
    const form = e.target
    const { error } = await supabase.auth.updateUser({ password: new FormData(form).get('password') })
    setMessage({ bad: !!error, text: error ? error.message : 'Password badal gaya' })
    if (!error) form.reset()
  }

  return (
    <>
      <h1>Meri dukaan</h1>
      {message && <p className={message.bad ? 'error' : 'ok'}>{message.text}</p>}
      {!stores && !message && <p>Loading...</p>}
      {stores?.length === 0 && <p>Aapke account se koi dukaan judi nahi hai. Vyvro se contact karein.</p>}
      {stores?.map((s) => (
        <div key={s.id}>
        <form className="card" onSubmit={(e) => save(e, s.id)}>
          <a href={`/store/${s.slug}`}>Apni dukaan dekhein: /store/{s.slug}</a>
          {FIELDS.map(([key, label]) => (
            <label key={key}>{label}
              <input name={key} defaultValue={s[key]} type={key === 'brand_color' ? 'color' : 'text'} required={key === 'name'} />
            </label>
          ))}
          <button>Save</button>
        </form>
        {s.is_active && <Products storeId={s.id} />}
        </div>
      ))}
      <form className="card" onSubmit={changePassword}>
        <h2>Password badlein</h2>
        <label>Naya password<input name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
        <button>Badlein</button>
      </form>
    </>
  )
}
