import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Keys na hon to app saaf message dikhaye, safed screen nahi
// Admin, Seller aur customer ka login alag-alag jagah save hota hai
const path = window.location.pathname
export const area = path.startsWith('/admin') ? 'admin' : path.startsWith('/store/') ? 'shop' : 'seller'
export const supabase = url && key ? createClient(url, key, { auth: { storageKey: 'vyvro-' + area } }) : null


// Advance mein mobile ke aakhri 2 ank paise ban kar judte hain (00 ho to 1 rupaya), taaki bank entry pehchani ja sake
export const payAmount = (advance, phone) => ((Math.round(Number(advance) * 100) + (Number(String(phone).slice(-2)) || 100)) / 100).toFixed(2)
