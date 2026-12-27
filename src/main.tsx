import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import Landing from './pages/Landing'
import ClientApp from './pages/Client'
import AdminApp from './pages/Admin'
import Shop from './pages/Shop'
import Legal from './pages/Legal'
import { Toasts } from './components/ui'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/klient/*" element={<ClientApp />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/sluzby/*" element={<Shop />} />
        <Route path="/pravne/:id?" element={<Legal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toasts />
    </BrowserRouter>
  </StrictMode>
)
