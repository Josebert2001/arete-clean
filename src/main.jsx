import './lib/trustedTypes' // first: its policies must exist before anything renders
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { initSentry } from './lib/sentry'
import { recoverFromStaleChunk } from './utils/appUpdate'
import './index.css'

initSentry()

// "Save this course for offline" (utils/offlineCourse.js) finds the scripts a
// course page runs on from the browser's resource timings. The default buffer
// keeps only the first 250 requests of a visit, and a long session of fonts,
// figures and chunks runs past that before the button is pressed.
performance.setResourceTimingBufferSize?.(2000)

// A release can take over while this page still runs the previous build; a
// screen opened before the page reloads then asks for a chunk that no longer
// exists. Reload onto the new build instead of showing an error (at most once
// per 30 s — see utils/appUpdate.js).
window.addEventListener('vite:preloadError', (event) => { recoverFromStaleChunk(event) })

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
