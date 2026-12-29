import { useState } from 'react'
import { supabase, area } from './supabase'

export default function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const form = new FormData(e.target)
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({
      email: form.get('email').trim(),
      password: form.get('password'),
    })
    setBusy(false)
    if (error) setError('Login failed: ' + error.message)
  }

  return (
    <main>
      <h1>{area === 'admin' ? 'VYVRO Admin Login' : 'Seller Center Login'}</h1>
      <form className="card" onSubmit={submit}>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait...' : 'Login'}</button>
        <small>Need an account? Contact Vyvro Media Agency.</small>
      </form>
    </main>
  )
}
