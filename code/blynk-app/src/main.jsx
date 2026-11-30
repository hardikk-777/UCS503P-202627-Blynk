import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './index.css'
import App from './App.jsx'
import { ProfileGate } from './components/ProfileGate.jsx'

createRoot(document.getElementById('root')).render(
  <ProfileGate>
    <App />
  </ProfileGate>,
)
