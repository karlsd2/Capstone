import React from 'react'
import ReactDOM from 'react-dom/client'
import App from "./app/App"
import { initializeSeason } from "./app/lib/initializeSeason"
import { systemName } from "./app/components/Brand"
import { LegalPage, legalDocuments } from "./app/components/Legal"
import './styles/index.css'

const legalId = new URLSearchParams(window.location.search).get("legal")
const legalPage = legalDocuments.find(page => page.id === legalId)
if (legalPage) document.title = `${legalPage.title} | ${systemName}`

if (!legalPage) {
  try {
    initializeSeason()
  } catch (error) {
    console.warn("Could not load the TaekFlow sample season.", error)
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {legalPage ? <LegalPage page={legalPage} /> : <App />}
  </React.StrictMode>,
)
