import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import '@fontsource/fredoka/700.css'
import './styles.css'
import { useVend } from './store.js'

// open the page with ?debug to drive the machine from the console: vend.getState().tapSlot('C3')
if (location.search.includes('debug')) window.vend = useVend
createRoot(document.getElementById('root')).render(<App />)
