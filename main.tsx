import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Shop } from './Shop'
import { Login, Dashboard } from './Admin'
import './index.css'
ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter><Routes>
    <Route path="/admin/login" element={<Login />} />
    <Route path="/admin/dashboard" element={<Dashboard />} />
    <Route path="/admin" element={<Navigate to="/admin/login" />} />
    <Route path="/*" element={<Shop />} />
  </Routes></BrowserRouter>)
