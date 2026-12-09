import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { initSentry } from './lib/sentry'
import './index.css'

initSentry()

// "Save this course for offline" (utils/offlineCourse.js) finds the scripts a
// course page runs on from the browser's resource timings. The default buffer
// keeps only the first 250 requests of a visit, and a long session of fonts,
// figures and chunks runs past that before the button is pressed.
performance.setResourceTimingBufferSize?.(2000)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
