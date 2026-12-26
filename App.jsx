import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login from './Login.jsx'
import Admin from './Admin.jsx'
import Seller from './Seller.jsx'
import Storefront from './Storefront.jsx'

export default function App() {
  if (!supabase) return <main><p className="error">Supabase ki URL aur key set nahi hai.</p></main>
  const match = window.location.pathname.match(/^\/store\/([a-z0-9-]+)\/?$/)
  return match ? <Storefront slug={match[1]} /> : <Panel />
}

function Panel() {
  const [session, setSession] = useState(undefined)
  const [isAdmin, setIsAdmin] = useState(undefined)
  const [error, setError] = useState('')
  const userId = session?.user.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    setIsAdmin(undefined)
    setError('')
    if (!userId) return
    supabase.from('profiles').select('is_super_admin').eq('id', userId).single()
      .then(({ data, error }) => (error ? setError(error.message) : setIsAdmin(data.is_super_admin)))
  }, [userId])

  if (session === undefined) return <main><p>Loading...</p></main>
  if (!session) return <Login />

  return (
    <main>
      <header>
        <strong>VYVRO SHOP OS</strong>
        <button className="secondary" onClick={() => supabase.auth.signOut()}>Logout</button>
      </header>
      {error && <p className="error">{error}</p>}
      {!error && isAdmin === undefined && <p>Loading...</p>}
      {isAdmin === true && <Admin />}
      {isAdmin === false && <Seller userId={userId} />}
    </main>
  )
}
