import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { supabase } from './supabase'

const STEPS = [['naya', 'Order mila'], ['accept', 'Accept hua'], ['packed', 'Pack ho gaya'], ['shipped', 'Courier ko diya'], ['delivered', 'Pahunch gaya']]

export function Checkout({ store, lines: startLines, onPlaced, onClose }) {
  // Checkout khulte hi list pakki; order ke baad cart khali ho tab bhi yeh dikhe
  const [lines] = useState(startLines)
  const summary = lines.map((l) => `${l.item.name} × ${l.qty}`).join('\n')
  const [info, setInfo] = useState(null)
  const [qr, setQr] = useState('')
  const [order, setOrder] = useState(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const total = order?.total ?? lines.reduce((n, l) => n + l.item.price * l.qty, 0) + Number(store.delivery_charge || 0)
  const advance = order?.advance ?? Math.ceil(Math.round(total * 100) * (store.advance_percent ?? 50) / 10000)
  const upi = `upi://pay?pa=${encodeURIComponent(store.upi_id || '')}&pn=${encodeURIComponent(store.name)}&am=${advance}&cu=INR`

  useEffect(() => { if (info && advance > 0) QRCode.toDataURL(upi, { width: 240 }).then(setQr) }, [info, upi])

  async function place(e) {
    e.preventDefault()
    const utr = new FormData(e.target).get('utr')?.trim()
    setBusy(true)
    setError('')
    let current = order
    if (!current) {
      const { data, error } = await supabase.rpc('place_order', { p_store: store.id, p_customer: info, p_items: lines.map((l) => ({ id: l.item.id, qty: l.qty })) })
      if (error) { setBusy(false); return setError(error.message) }
      current = data
      setOrder(data)
    }
    if (advance > 0) {
      const { data, error } = await supabase.rpc('submit_utr', { p_order: current.order_no, p_phone: info.phone, p_utr: utr })
      if (error || !data) { setBusy(false); return setError(error?.message ?? 'UTR save nahi hua') }
    }
    try { localStorage.setItem('last-order', JSON.stringify({ no: current.order_no, phone: info.phone })) } catch {}
    setBusy(false)
    setDone(true)
    onPlaced?.()
  }

  const wa = (store.whatsapp || '').replace(/\D/g, '')
  const field = (name, label, extra) => <label>{label}<input name={name} required defaultValue={info?.[name]} {...extra} /></label>

  return (
    <div className="st-sheet"><div className="st-detail st-form">
      {!done && <button className="st-back" onClick={onClose}>← Wapas</button>}
      <h2>{done ? 'Order ho gaya! 🎉' : info ? 'Advance payment' : 'Delivery ka pata'}</h2>
      <p className="st-note" style={{ whiteSpace: 'pre-line' }}>{summary}</p>
      <p className="st-note"><strong>Total ₹{total}</strong> · Advance ₹{advance} · Baaki ₹{total - advance}</p>
      {!store.upi_id && advance > 0 ? <p className="st-out">Online order abhi chalu nahi hai.</p> : done ? (
        <>
          <p className="st-note">Order number: <strong>{order.order_no}</strong><br />Ise likh lijiye. {advance > 0 ? 'Dukaan payment jaanch kar order accept karegi.' : 'Paisa delivery par dena hai.'}</p>
          {wa && <a className="st-buy" href={`https://wa.me/91${wa.slice(-10)}?text=${encodeURIComponent(`Naya order ${order.order_no}\n${summary}\nTotal ₹${total}, advance ₹${advance}`)}`}>Dukaan ko WhatsApp par batayein</a>}
          <button className="st-back" onClick={onClose}>Dukaan par wapas</button>
        </>
      ) : !info ? (
        <form onSubmit={(e) => { e.preventDefault(); setInfo(Object.fromEntries(new FormData(e.target))) }}>
          {field('name', 'Poora naam', { minLength: 2 })}
          {field('phone', 'Mobile number (10 ank)', { inputMode: 'numeric', pattern: '[6-9][0-9]{9}', maxLength: 10 })}
          {field('address', 'Ghar, gali, gaon/mohalla', { minLength: 10 })}
          {field('landmark', 'Paas ki pehchaan', { required: false })}
          {field('city', 'Shehar / Zila', { minLength: 2 })}
          {field('state', 'Rajya', { minLength: 2 })}
          {field('pincode', 'Pincode', { inputMode: 'numeric', pattern: '[1-9][0-9]{5}', maxLength: 6 })}
          <button>Aage badhein</button>
        </form>
      ) : (
        <form onSubmit={place}>
          {advance > 0 && <>
            {qr && <img className="st-qr" src={qr} alt="UPI QR" />}
            <p className="st-note">UPI ID: <strong>{store.upi_id}</strong><br />₹{advance} bhejiye, phir 12 ank ka UTR yahan likhiye.</p>
            <a className="st-back" href={upi}>UPI app kholein</a>
            <label>UTR number<input name="utr" required inputMode="numeric" pattern="[0-9]{12}" maxLength="12" /></label>
          </>}
          {error && <p className="st-out">{error}</p>}
          <button disabled={busy}>{busy ? 'Ruko...' : 'Place Order'}</button>
          {!order && <button type="button" className="secondary" onClick={() => setInfo(null)}>Pata badlein</button>}
        </form>
      )}
    </div></div>
  )
}

export function Track({ onClose }) {
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')
  let last = {}
  try { last = JSON.parse(localStorage.getItem('last-order')) || {} } catch {}

  async function find(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const res = await supabase.rpc('track_order', { p_order: f.get('no'), p_phone: f.get('phone') })
    setData(res.data)
    setMessage(res.data ? '' : 'Order nahi mila. Number jaanchiye.')
  }
  const at = STEPS.findIndex(([key]) => key === data?.status)

  return (
    <div className="st-sheet"><div className="st-detail st-form">
      <button className="st-back" onClick={onClose}>← Wapas</button>
      <h2>Mera Order</h2>
      <form onSubmit={find}>
        <label>Order number<input name="no" required defaultValue={last.no} /></label>
        <label>Mobile number<input name="phone" required inputMode="numeric" defaultValue={last.phone} /></label>
        <button>Status dekhein</button>
      </form>
      {message && <p className="st-out">{message}</p>}
      {data && (data.status === 'cancelled' ? <p className="st-out">Order cancel ho gaya hai.</p> : (
        <>
          <ol className="st-steps">{STEPS.map(([key, label], i) => <li key={key} className={i <= at ? 'on' : ''}>{label}</li>)}</ol>
          <p className="st-note">Total ₹{data.total} · Advance ₹{data.advance} {data.paid ? '(mil gaya)' : '(jaanch baaki)'}{data.courier && <><br />Courier: {data.courier}</>}</p>
          {data.tracking_url && <a className="st-back" href={data.tracking_url}>Courier tracking kholein</a>}
        </>
      ))}
    </div></div>
  )
}
