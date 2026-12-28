import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import './panel.css'

const NEXT = { naya: ['accept', 'Order accept karein'], accept: ['packed', 'Pack ho gaya'], packed: ['shipped', 'Courier ko de diya'], shipped: ['delivered', 'Delivered ho gaya'] }
export const LABEL = { naya: 'Naya', accept: 'Pack karna hai', packed: 'Courier dena hai', shipped: 'Raaste mein', delivered: 'Delivered', cancelled: 'Cancel' }
const FILTERS = [['baaki', 'Baaki'], ['naya', 'Naye'], ['accept', 'Pack karna'], ['packed', 'Courier dena'], ['shipped', 'Raaste mein'], ['delivered', 'Delivered'], ['cancelled', 'Cancel']]
export const isPending = (o) => !['delivered', 'cancelled'].includes(o.status)
export const money = (n) => '₹' + Number(n).toLocaleString('en-IN')

export function age(iso) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso)) / 60000))
  if (min < 60) return `${min} minute pehle`
  if (min < 1440) return `${Math.floor(min / 60)} ghante pehle`
  return `${Math.floor(min / 1440)} din pehle`
}

export function useOrders(storeId) {
  const [orders, setOrders] = useState(null)
  const [message, setMessage] = useState('')
  const seen = useRef(null)

  async function load() {
    const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('store_id', storeId)
      .order('created_at', { ascending: false }).limit(200)
    if (error) return setMessage(error.message)
    const paid = data.filter((o) => o.utr || Number(o.advance) === 0)
    const fresh = paid.filter((o) => o.status === 'naya').length
    if (seen.current !== null && fresh > seen.current) { navigator.vibrate?.(500); setMessage('🔔 Naya order aaya hai!') }
    seen.current = fresh
    setOrders(paid)
  }
  useEffect(() => {
    seen.current = null
    setOrders(null)
    load()
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [storeId])

  async function change(id, values) {
    const { data, error } = await supabase.from('orders').update(values).eq('id', id).select()
    setMessage(error?.message ?? (data.length ? '' : 'Badlav nahi hua'))
    await load()
  }
  return { orders, message, load, change }
}

export function OrderCard({ o, change }) {
  const [busy, setBusy] = useState(false)
  const [courier, setCourier] = useState(false)
  const due = Number(o.advance) > 0 && !o.payment_verified
  async function run(values) {
    setBusy(true)
    await change(o.id, values)
    setBusy(false)
    setCourier(false)
  }
  function ship(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    run({ status: 'shipped', courier: f.get('courier').trim(), tracking_url: f.get('link').trim() })
  }
  return (
    <div className={'pn-order s-' + o.status}>
      <div className="pn-top">
        <span className="pn-chip">{LABEL[o.status]}</span>
        <small>{age(o.created_at)}</small>
      </div>
      <div className="pn-top"><strong className="pn-name">{o.customer_name}</strong><strong>{money(o.total)}</strong></div>
      <ul>{o.order_items.map((i, n) => <li key={n}>{i.name} × {i.qty}</li>)}</ul>
      <p className={due ? 'pn-pay due' : 'pn-pay'}>
        {Number(o.advance) === 0 ? 'COD: delivery par ' + money(o.total)
          : due ? `${money(o.advance)} jaanchna hai · UTR ${o.utr}`
          : `${money(o.advance)} mil gaya · delivery par ${money(o.total - o.advance)}`}
      </p>
      <div className="pn-actions">
        <a href={`tel:${o.phone}`}>Call</a>
        <a href={`https://wa.me/91${o.phone}`}>WhatsApp</a>
      </div>
      <details>
        <summary>Pata aur order number</summary>
        <p>{o.order_no}<br />{o.phone}<br />{o.address}, {o.landmark && o.landmark + ', '}{o.city}, {o.state} - {o.pincode}<br />{new Date(o.created_at).toLocaleString('en-IN')}{o.courier && <><br />Courier: {o.courier}</>}</p>
        {isPending(o) && <button className="secondary" disabled={busy} onClick={() => confirm('Order cancel karein?') && run({ status: 'cancelled' })}>Order cancel karein</button>}
      </details>
      {due && isPending(o) && <button className="pn-main" disabled={busy} onClick={() => confirm('Bank app mein paisa aa gaya?') && run({ payment_verified: true })}>Paisa mil gaya</button>}
      {NEXT[o.status] && !(o.status === 'naya' && due) && !courier && (
        <button className="pn-main" disabled={busy} onClick={() => (o.status === 'packed' ? setCourier(true) : run({ status: NEXT[o.status][0] }))}>{NEXT[o.status][1]}</button>
      )}
      {courier && (
        <form onSubmit={ship}>
          <label>Courier / delivery wale ka naam<input name="courier" required /></label>
          <label>Tracking link (na ho to khali)<input name="link" type="url" pattern="https://.*" placeholder="https://" /></label>
          <button className="pn-main" disabled={busy}>Bhej diya</button>
          <button type="button" className="secondary" onClick={() => setCourier(false)}>Wapas</button>
        </form>
      )}
    </div>
  )
}

export function OrderList({ data, filter, setFilter }) {
  const { orders, message, load, change } = data
  const match = (o, key) => (key === 'baaki' ? isPending(o) : o.status === key)
  const shown = (orders ?? []).filter((o) => match(o, filter))
  if (filter !== 'delivered' && filter !== 'cancelled') shown.reverse()
  return (
    <>
      <div className="pn-head"><h2>Orders</h2><button className="secondary" onClick={load}>Refresh</button></div>
      {message && <p className="ok">{message}</p>}
      <nav className="pn-filters">{FILTERS.map(([key, label]) => (
        <button key={key} className={key === filter ? 'on' : ''} onClick={() => setFilter(key)}>{label} {(orders ?? []).filter((o) => match(o, key)).length}</button>
      ))}</nav>
      {!orders && !message && <p>Loading...</p>}
      {orders && shown.length === 0 && <p className="pn-empty">Is list mein koi order nahi.</p>}
      {shown.map((o) => <OrderCard key={o.id} o={o} change={change} />)}
    </>
  )
}

export function PaymentSettings({ storeId }) {
  const [store, setStore] = useState(null)
  const [message, setMessage] = useState('')
  useEffect(() => {
    supabase.from('stores').select('upi_id,advance_percent,delivery_charge').eq('id', storeId).single().then(({ data }) => setStore(data))
  }, [storeId])

  async function save(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const { data, error } = await supabase.from('stores').update({ upi_id: f.get('upi').trim(), advance_percent: Number(f.get('pct')), delivery_charge: Number(f.get('del')) }).eq('id', storeId).select('id')
    setMessage(error?.message ?? (data.length ? 'Payment setting save ho gayi' : 'Save nahi hua'))
  }
  if (!store) return null
  return (
    <form className="card" onSubmit={save}>
      <h2>Payment setting</h2>
      {!store.upi_id && <p className="error">UPI ID bharein, tabhi online order chalega.</p>}
      <label>UPI ID<input name="upi" required autoCapitalize="none" defaultValue={store.upi_id ?? ''} /></label>
      <label>Advance % (0 = poora delivery par)<input name="pct" type="number" min="0" max="100" required defaultValue={store.advance_percent} /></label>
      <label>Delivery charge ₹<input name="del" type="number" min="0" required defaultValue={store.delivery_charge} /></label>
      {message && <p className="ok">{message}</p>}
      <button>Save</button>
    </form>
  )
}

// Super Admin ki screen ke liye
export default function Orders({ storeId }) {
  const data = useOrders(storeId)
  const [filter, setFilter] = useState('baaki')
  return (
    <div>
      <OrderList data={data} filter={filter} setFilter={setFilter} />
      <PaymentSettings storeId={storeId} />
    </div>
  )
}
