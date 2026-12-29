import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Products from './Products.jsx'
import { useOrders, OrderCard, OrderList, PaymentSettings, isPending, money } from './Orders.jsx'

const FIELDS = [
  ['name', 'Store Name'],
  ['tagline', 'Tagline'],
  ['whatsapp', 'WhatsApp Number'],
  ['phone', 'Phone Number'],
  ['address', 'Store Address'],
  ['brand_color', 'Brand Color'],
]

export default function Seller({ userId }) {
  const [stores, setStores] = useState(null)
  const [message, setMessage] = useState(null)
  const [storeId, setStoreId] = useState(null)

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
    else if (!data.length) setMessage({ bad: true, text: 'Not saved. Please contact Vyvro.' })
    else setMessage({ bad: false, text: 'Saved' })
  }

  async function changePassword(e) {
    e.preventDefault()
    const form = e.target
    const { error } = await supabase.auth.updateUser({ password: new FormData(form).get('password') })
    setMessage({ bad: !!error, text: error ? error.message : 'Password changed' })
    if (!error) form.reset()
  }

  if (!stores) return <p className={message ? 'error' : ''}>{message?.text ?? 'Loading...'}</p>
  if (stores.length === 0) return <p>No store is linked to your account. Please contact Vyvro.</p>
  const store = stores.find((s) => s.id === storeId) ?? stores[0]

  const settings = (
    <>
      {message && <p className={message.bad ? 'error' : 'ok'}>{message.text}</p>}
      <form className="card" key={store.id} onSubmit={(e) => save(e, store.id)}>
        <h2>Store Details</h2>
        {FIELDS.map(([key, label]) => (
          <label key={key}>{label}
            <input name={key} defaultValue={store[key]} type={key === 'brand_color' ? 'color' : 'text'} required={key === 'name'} />
          </label>
        ))}
        <button>Save</button>
      </form>
      {store.is_active && <PaymentSettings storeId={store.id} />}
      <form className="card" onSubmit={changePassword}>
        <h2>Change Password</h2>
        <label>New Password<input name="password" type="password" minLength={8} required autoComplete="new-password" /></label>
        <button>Update Password</button>
      </form>
    </>
  )

  return (
    <>
      {stores.length > 1 && (
        <select value={store.id} onChange={(e) => setStoreId(e.target.value)}>
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}
      <div className="pn-head">
        <h1>{store.name}</h1>
        <a href={`/store/${store.slug}`}>View Store</a>
      </div>
      {store.is_active ? <Dashboard key={store.id} storeId={store.id} settings={settings} /> : <><p className="error">Your store is closed. Please contact Vyvro.</p>{settings}</>}
    </>
  )
}

const TABS = [['home', '🏠', 'Dashboard'], ['orders', '📦', 'Orders'], ['products', '🛍️', 'Products'], ['settings', '⚙️', 'Settings']]

function Dashboard({ storeId, settings }) {
  const [tab, setTab] = useState('home')
  const [filter, setFilter] = useState('baaki')
  const data = useOrders(storeId)
  const [low, setLow] = useState([])

  useEffect(() => {
    if (tab !== 'home') return
    supabase.from('products').select('id,name,stock').eq('store_id', storeId).eq('is_active', true).lte('stock', 2).order('stock').limit(10)
      .then(({ data }) => setLow(data ?? []))
  }, [tab, storeId])

  const go = (name, key) => { if (key) setFilter(key); setTab(name); scrollTo(0, 0) }
  const orders = data.orders ?? []
  const count = (status) => orders.filter((o) => o.status === status).length
  const today = orders.filter((o) => new Date(o.created_at).toDateString() === new Date().toDateString() && o.status !== 'cancelled')
  const sale = today.filter((o) => o.status !== 'naya').reduce((n, o) => n + Number(o.total), 0)
  const pending = orders.filter(isPending).reverse()
  const badge = count('naya')

  return (
    <div className="pn">
      {tab === 'home' && (
        <>
          {data.message && <p className="ok">{data.message}</p>}
          <div className="pn-hero">
            <div><small>Today's Orders</small><strong>{data.orders ? today.length : '…'}</strong></div>
            <div><small>Today's Sales</small><strong>{data.orders ? money(sale) : '…'}</strong></div>
          </div>
          <div className="pn-tiles">
            {[['naya', 'New Orders'], ['accept', 'To Pack'], ['packed', 'To Ship'], ['shipped', 'In Transit']].map(([key, label]) => (
              <button key={key} className={'s-' + key} onClick={() => go('orders', key)}><strong>{count(key)}</strong>{label}</button>
            ))}
          </div>
          <div className="pn-head"><h2>Pending Orders ({pending.length})</h2><button className="secondary" onClick={data.load}>Refresh</button></div>
          {data.orders && pending.length === 0 && <p className="pn-empty">All caught up 👍</p>}
          {pending.slice(0, 5).map((o) => <OrderCard key={o.id} o={o} change={data.change} />)}
          {pending.length > 5 && <button className="secondary pn-wide" onClick={() => go('orders', 'baaki')}>View all {pending.length}</button>}
          {low.length > 0 && (
            <div className="card">
              <h2>Low Stock</h2>
              {low.map((p) => <div className="pn-top" key={p.id}><span>{p.name}</span><strong>{p.stock}</strong></div>)}
              <button className="secondary" onClick={() => go('products')}>Update Stock</button>
            </div>
          )}
        </>
      )}
      {tab === 'orders' && <OrderList data={data} filter={filter} setFilter={setFilter} />}
      {tab === 'products' && <Products storeId={storeId} withOrders={false} />}
      {tab === 'settings' && settings}
      <nav className="pn-nav">
        {TABS.map(([key, icon, label]) => (
          <button key={key} className={key === tab ? 'on' : ''} onClick={() => go(key)}>
            <span>{icon}{key === 'orders' && badge > 0 && <i>{badge}</i>}</span>{label}
          </button>
        ))}
      </nav>
    </div>
  )
}
