import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { supabase, payAmount } from './supabase'

const STEPS = [['naya', 'Order Placed'], ['accept', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['delivered', 'Delivered']]

// Database ke message ko saaf English mein dikhana
const friendly = (m) => m.includes('stock') ? 'Sorry, this product is out of stock.'
  : m.includes('pending') ? 'You already have 3 pending orders. Please wait for the store to confirm them.'
  : m.includes('Dukaan band') ? 'This store is closed right now.'
  : 'Could not place the order. Please check your details and try again.'

export function Checkout({ store, lines: startLines, onPlaced, onClose }) {
  // Checkout khulte hi list pakki; order ke baad cart khali ho tab bhi yeh dikhe
  const [lines] = useState(startLines)
  const summary = lines.map((l) => `${l.item.name} × ${l.qty}`).join('\n')
  const [info, setInfo] = useState(null)
  // Pichhla pata isi phone mein yaad rehta hai
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('my-address')) || {} } catch { return {} }
  })
  // Phone ka Back button sirf checkout band kare, dukaan se bahar na le jaye
  useEffect(() => {
    if (!history.state?.checkout) history.pushState({ checkout: true }, '')
    const back = () => onClose()
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])
  const leave = () => history.back()
  function next(e) {
    e.preventDefault()
    const address = Object.fromEntries(new FormData(e.target))
    try { localStorage.setItem('my-address', JSON.stringify(address)) } catch {}
    setSaved(address)
    setInfo(address)
  }
  const [qr, setQr] = useState('')
  const [order, setOrder] = useState(null)
  const [done, setDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const total = order?.total ?? lines.reduce((n, l) => n + l.item.price * l.qty, 0) + Number(store.delivery_charge || 0)
  const advance = order?.advance ?? Math.ceil(Math.round(total * 100) * (store.advance_percent ?? 50) / 10000)
  const pay = info && advance > 0 ? payAmount(advance, info.phone) : ''
  const upi = `upi://pay?pa=${encodeURIComponent(store.upi_id || '')}&pn=${encodeURIComponent(store.name)}&am=${pay}&cu=INR`

  useEffect(() => { if (info && advance > 0) QRCode.toDataURL(upi, { width: 240 }).then(setQr) }, [info, upi])

  async function place(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { data, error } = await supabase.rpc('place_order', { p_store: store.id, p_customer: info, p_items: lines.map((l) => ({ id: l.item.id, qty: l.qty })) })
    if (error) { setBusy(false); return setError(friendly(error.message)) }
    setOrder(data)
    try { localStorage.setItem('last-order', JSON.stringify({ no: data.order_no, phone: info.phone })) } catch {}
    setBusy(false)
    setDone(true)
    onPlaced?.()
  }

  const wa = (store.whatsapp || '').replace(/\D/g, '')
  const field = (name, label, extra) => <label>{label}<input name={name} required defaultValue={saved[name]} {...extra} /></label>

  return (
    <div className="st-sheet"><div className="st-detail st-form">
      {!done && <button className="st-back" onClick={leave}>← Back</button>}
      <h2>{done ? 'Order Placed! 🎉' : info ? (advance > 0 ? 'Payment' : 'Review Order') : 'Delivery Address'}</h2>
      <p className="st-note" style={{ whiteSpace: 'pre-line' }}>{summary}</p>
      <p className="st-note"><strong>Total ₹{total}</strong> · Advance ₹{advance} · Due on delivery ₹{total - advance}</p>
      {!store.upi_id && advance > 0 ? <p className="st-out">Online ordering is not available yet.</p> : done ? (
        <>
          <p className="st-note">Order ID: <strong>{order.order_no}</strong><br />{advance > 0 ? <><strong>Now send your payment screenshot on WhatsApp.</strong><br />Tap the button below, then attach the screenshot with 📎.</> : 'Pay in cash on delivery.'}</p>
          {wa && <a className="st-buy" href={`https://wa.me/91${wa.slice(-10)}?text=${encodeURIComponent(`Order ${order.order_no}\n${info.name}\n${summary}\nTotal ₹${total}, advance ₹${advance}${advance > 0 ? `\nAmount paid: ₹${pay}` : ''}${advance > 0 ? '\nSending my payment screenshot' : ''}`)}`}>{advance > 0 ? 'Send Screenshot on WhatsApp' : 'Message Store on WhatsApp'}</a>}
          <button className="st-back" onClick={leave}>Continue Shopping</button>
        </>
      ) : !info ? (
        <form onSubmit={next}>
          {field('name', 'Full Name', { minLength: 2, autoComplete: 'name' })}
          {field('phone', 'Mobile Number', { inputMode: 'numeric', pattern: '[6-9][0-9]{9}', maxLength: 10, autoComplete: 'tel-national' })}
          {field('address', 'Full Address (village/area, street, landmark)', { minLength: 10 })}
          {field('city', 'City / District', { minLength: 2 })}
          {field('pincode', 'Pincode', { inputMode: 'numeric', pattern: '[1-9][0-9]{5}', maxLength: 6 })}
          <label>State<input name="state" required minLength={2} defaultValue={saved.state || 'Bihar'} /></label>
          <button>Continue</button>
        </form>
      ) : (
        <form onSubmit={place}>
          {advance > 0 && <>
            <p className="st-note"><strong>Pay exactly ₹{pay} to confirm</strong><br />Includes ₹{(pay - advance).toFixed(2)} to identify your payment. Scan the QR or copy the UPI ID.</p>
            {qr && <img className="st-qr" src={qr} alt="UPI QR" />}
            <p className="st-note">UPI ID: <strong>{store.upi_id}</strong></p>
            <button type="button" className="st-back" onClick={() => navigator.clipboard?.writeText(store.upi_id).then(() => setCopied(true))}>{copied ? 'Copied ✓' : 'Copy UPI ID'}</button>
            <a className="st-back" href={upi}>Open UPI App</a>
            <p className="st-note">Take a <strong>screenshot</strong> of the payment. You will send it on WhatsApp next.</p>
          </>}
          {error && <p className="st-out">{error}</p>}
          <button disabled={busy}>{busy ? 'Please wait...' : advance > 0 ? 'I Have Paid – Place Order' : 'Place Order'}</button>
          <button type="button" className="secondary" onClick={() => setInfo(null)}>Change Address</button>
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
    setMessage(res.data ? '' : 'Order not found. Please check the details.')
  }
  const at = STEPS.findIndex(([key]) => key === data?.status)

  return (
    <div className="st-sheet"><div className="st-detail st-form">
      <button className="st-back" onClick={onClose}>← Back</button>
      <h2>Track Order</h2>
      <form onSubmit={find}>
        <label>Order ID<input name="no" required defaultValue={last.no} /></label>
        <label>Mobile Number<input name="phone" required inputMode="numeric" defaultValue={last.phone} /></label>
        <button>Track</button>
      </form>
      {message && <p className="st-out">{message}</p>}
      {data && (data.status === 'cancelled' ? <p className="st-out">This order was cancelled.</p> : (
        <>
          <ol className="st-steps">{STEPS.map(([key, label], i) => <li key={key} className={i <= at ? 'on' : ''}>{label}</li>)}</ol>
          <p className="st-note">Total ₹{data.total} · Advance ₹{data.advance} {data.paid ? '(received)' : '(being verified)'}{data.courier && <><br />Courier: {data.courier}</>}</p>
          {data.tracking_url && <a className="st-back" href={data.tracking_url}>Open Courier Tracking</a>}
        </>
      ))}
    </div></div>
  )
}
