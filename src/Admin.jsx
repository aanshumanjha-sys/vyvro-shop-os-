import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Products from './Products.jsx'

export default function Admin() {
  const [stores, setStores] = useState(null)
  const [message, setMessage] = useState(null)
  const [openId, setOpenId] = useState(null)

  async function load() {
    const { data, error } = await supabase.from('stores').select('*').order('created_at')
    if (error) setMessage({ bad: true, text: error.message })
    else setStores(data)
  }
  useEffect(() => { load() }, [])

  async function run(fn, args, okText, form) {
    const { error } = await supabase.rpc(fn, args)
    setMessage({ bad: !!error, text: error ? error.message : okText })
    if (!error) { form?.reset(); load() }
  }

  function createStore(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    run('create_store', { p_slug: f.get('slug'), p_name: f.get('name'), p_business_type: f.get('type') },
      'Dukaan ban gayi', e.target)
  }

  function assign(e, id) {
    e.preventDefault()
    run('assign_store_owner', { p_store: id, p_email: new FormData(e.target).get('email') },
      'Owner jud gaya', e.target)
  }

  return (
    <>
      <h1>Super Admin</h1>
      {message && <p className={message.bad ? 'error' : 'ok'}>{message.text}</p>}
      <form className="card" onSubmit={createStore}>
        <h2>Nayi dukaan</h2>
        <label>Dukaan ka naam<input name="name" required minLength={2} maxLength={80} /></label>
        <label>Link ka naam (chhote akshar, jaise jewellery)
          <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={40} autoCapitalize="none" />
        </label>
        <label>Kis cheez ki dukaan<input name="type" /></label>
        <button>Create Store</button>
      </form>

      <h2>Saari dukaanein {stores && `(${stores.length})`}</h2>
      {!stores && <p>Loading...</p>}
      {stores?.length === 0 && <p>Abhi koi dukaan nahi hai.</p>}
      {stores?.map((s) => (
        <section className="card" key={s.id}>
          <h3>{s.name} {!s.is_active && <span className="badge">Band</span>}</h3>
          <a href={`/store/${s.slug}`}>/store/{s.slug}</a>
          <button onClick={() => setOpenId(openId === s.id ? null : s.id)}>
            {openId === s.id ? 'Products band karein' : 'Products sambhalein'}
          </button>
          {openId === s.id && <Products storeId={s.id} />}
          <form onSubmit={(e) => assign(e, s.id)}>
            <label>Owner ka email<input name="email" type="email" required /></label>
            <button>Owner jodein</button>
          </form>
          <button className="secondary"
            onClick={() => run('admin_set_store', { p_store: s.id, p_slug: s.slug, p_active: !s.is_active },
              s.is_active ? 'Dukaan band ki' : 'Dukaan chalu ki')}>
            {s.is_active ? 'Dukaan band karein' : 'Dukaan chalu karein'}
          </button>
        </section>
      ))}
    </>
  )
}
