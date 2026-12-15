// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from "@capacitor/core";
import './index.css'
import App from './App.jsx'

if (Capacitor.getPlatform() === "ios") {
  const viewportMeta = document.querySelector('meta[name="viewport"]');
  if (viewportMeta) {
    viewportMeta.setAttribute(
      "content",
      "width=device-width, initial-scale=1.0, viewport-fit=cover"
    );
  }
}

createRoot(document.getElementById('root')).render(
  // <StrictMode>
    <App />
  // </StrictMode>,
)
