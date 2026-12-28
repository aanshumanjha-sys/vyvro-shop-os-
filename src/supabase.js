import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Keys na hon to app saaf message dikhaye, safed screen nahi
export const supabase = url && key ? createClient(url, key) : null
