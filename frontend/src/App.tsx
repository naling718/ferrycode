import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import type { ApiClient } from './api/client'
import HistoryPanel from './components/HistoryPanel.tsx'
import UserMenu from './components/UserMenu.tsx'
import ClaimPage from './pages/ClaimPage.tsx'
import SharePage from './pages/SharePage.tsx'
import { loadSent, saveSent, type SentFile } from './share/sentStore'

// The two tabs are real links, so /receive/<code> links and QR codes open the Receive tab,
// and refresh and Back keep the tab. They are only styled as tabs.
// (The UI says send and receive; the code keeps the API's words, share and claim. See the spec's glossary.)
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 text-base font-semibold transition-colors ${
    isActive ? 'bg-paper text-ink shadow-sm' : 'text-muted hover:text-ink'
  }`

/** api: tests pass a client with a fake backend; the app itself uses the default client. */
export default function App({ api }: { api?: ApiClient }) {
  // Kept here, above the tabs, so a share result survives switching to Receive and back,
  // and in sessionStorage, so it survives a refresh too (D7).
  // useState(loadSent), not useState(loadSent()): React calls the function only on the first render,
  // instead of reading sessionStorage again on every render.
  const [shareResult, setShareResult] = useState<SentFile | null>(loadSent)
  // Goes up after every send and every receive, which tells the History list to reload.
  const [historyVersion, setHistoryVersion] = useState(0)
  const historyChanged = () => setHistoryVersion((n) => n + 1)

  function handleShareResult(result: SentFile | null) {
    setShareResult(result)
    saveSent(result) // null ("Share another file") clears it
    if (result) historyChanged() // null is "Share another file", which adds nothing to the history
  }

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-xl items-center justify-between gap-4 px-4 pt-6">
        <span className="font-mono text-lg font-medium tracking-tight">FlashShare</span>
        <UserMenu />
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-16">
        <nav aria-label="Share or receive" className="mb-5 flex gap-1 rounded-xl bg-tab p-1">
          <NavLink to="/" end className={tabClass}>Share file</NavLink>
          <NavLink to="/receive" className={tabClass}>Receive file</NavLink>
        </nav>
        <Routes>
          <Route path="/" element={<SharePage result={shareResult} onResult={handleShareResult} api={api} />} />
          <Route path="/receive" element={<ClaimPage api={api} onClaimed={historyChanged} />} />
          <Route path="/receive/:code" element={<ClaimPage api={api} onClaimed={historyChanged} />} />
        </Routes>
        <HistoryPanel refreshKey={historyVersion} api={api} />
      </main>
    </div>
  )
}
