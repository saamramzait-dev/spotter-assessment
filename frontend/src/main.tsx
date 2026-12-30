import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startThemeSync } from '@/stores/theme-store'
import { App } from './App.tsx'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

startThemeSync()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
