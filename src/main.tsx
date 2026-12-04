import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { removeLegacyLocalData } from './lib/localData'
import { initTheme } from './lib/theme'

initTheme()

// Dữ liệu giờ ở Supabase: dọn các key localStorage của phiên bản cũ.
removeLegacyLocalData()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
