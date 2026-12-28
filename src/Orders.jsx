import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

const NEXT = { naya: ['accept', 'Accept karein'], accept: ['packed', 'Pack ho gaya'], packed: ['shipped', 'Courier ko diya'], shipped: ['delivered', 'Delivered'] }
const LABEL = { naya: 'Naya', accept: 'Accept', packed: 'Packed', shipped: 'Courier mein', delivered: 'Delivered', cancelled: 'Cancel' }

export default function Orders({ storeId }) {
  const [orders, setOrders] = useState([])
  const [store, setStore] = useState(null)
  const [message, setMessage] = useState('')
  const seen = useRef(null)

  async function load() {
    const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('store_id', storeId)
      .order('created_at', { ascending: false }).limit(100)
    if (error) return setMessage(error.message)
    const paid = data.filter((o) => o.utr || Number(o.advance) === 0)
    const fresh = paid.filter((o) => o.status === 'naya').length
    if (seen.current !== null && fresh > seen.current) { navigator.vibrate?.(500); setMessage('🔔 Naya order aaya hai!') }
    seen.current = fresh
    setOrders(paid)
  }
  useEffect(() => {
    load()
    supabase.from('stores').select('upi_id,advance_percent,delivery_charge').eq('id', storeId).single().then(({ data }) => setStore(data))
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [storeId])

  async function change(id, values) {
    const { data, error } = await supabase.from('orders').update(values).eq('id', id).select()
    setMessage(error?.message ?? (data.length ? '' : 'Badlav nahi hua'))
    load()
  }
  async function saveSettings(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const { data, error } = await supabase.from('stores').update({ upi_id: f.get('upi').trim(), advance_percent: Number(f.get('pct')), delivery_charge: Number(f.get('del')) }).eq('id', storeId).select('id')
    setMessage(error?.message ?? (data.length ? 'Payment setting save ho gayi' : 'Save nahi hua'))
  }
  function advanceStatus(o) {
    const values = { status: NEXT[o.status][0] }
    if (values.status === 'shipped') {
      values.courier = prompt('Courier ka naam') || ''
      values.tracking_url = prompt('Tracking link (https://...), na ho to khali') || ''
    }
    change(o.id, values)
  }

  const fresh = orders.filter((o) => o.status === 'naya').length
  return (
    <div className="card">
      <h2>Orders {fresh > 0 && `🔔 ${fresh} naye`}</h2>
      {message && <p className="ok">{message}</p>}
      {store && (
        <details open={!store.upi_id}>
          <summary>Payment setting</summary>
          <form onSubmit={saveSettings}>
            <label>UPI ID<input name="upi" required defaultValue={store.upi_id ?? ''} /></label>
            <label>Advance %<input name="pct" type="number" min="0" max="100" required defaultValue={store.advance_percent} /></label>
            <label>Delivery charge ₹<input name="del" type="number" min="0" required defaultValue={store.delivery_charge} /></label>
            <button>Save</button>
          </form>
        </details>
      )}
      <button className="secondary" onClick={load}>Refresh</button>
      {orders.length === 0 && <p>Abhi koi order nahi.</p>}
      {orders.map((o) => (
        <details key={o.id}>
          <summary>{o.order_no} · ₹{o.total} · {LABEL[o.status]}</summary>
          <p>{o.order_items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</p>
          <p>{o.customer_name}, <a href={`tel:${o.phone}`}>{o.phone}</a> · <a href={`https://wa.me/91${o.phone}`}>WhatsApp</a><br />
            {o.address}, {o.landmark && o.landmark + ', '}{o.city}, {o.state} - {o.pincode}<br />
            {new Date(o.created_at).toLocaleString('en-IN')}<br />
            Advance ₹{o.advance}, UTR: <strong>{o.utr}</strong>, baaki ₹{o.total - o.advance}</p>
          {!o.payment_verified && o.status !== 'cancelled' && <button onClick={() => confirm('Bank app mein paisa aa gaya?') && change(o.id, { payment_verified: true })}>Advance mil gaya</button>}
          {NEXT[o.status] && <button disabled={o.status === 'naya' && !o.payment_verified && Number(o.advance) > 0} onClick={() => advanceStatus(o)}>{NEXT[o.status][1]}</button>}
          {!['delivered', 'cancelled'].includes(o.status) && <button className="secondary" onClick={() => confirm('Order cancel karein?') && change(o.id, { status: 'cancelled' })}>Cancel order</button>}
        </details>
      ))}
    </div>
  )
}
