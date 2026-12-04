import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const url: unknown = import.meta.env.VITE_SUPABASE_URL
const key: unknown = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (typeof url !== 'string' || !url || typeof key !== 'string' || !key) {
  throw new Error('Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY. Tạo file .env.local theo .env.example.')
}

// Publishable key được phép nằm ở frontend: quyền truy cập dữ liệu do RLS quyết định.
export const supabase = createClient<Database>(url, key)
