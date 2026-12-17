import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import type { ApiClient } from './api/client'
import HistoryPanel from './components/HistoryPanel.tsx'
import SellingPoints from './components/SellingPoints.tsx'
import UserMenu from './components/UserMenu.tsx'
import ClaimPage from './pages/ClaimPage.tsx'
import SharePage from './pages/SharePage.tsx'
import { loadSent, saveSent, type SentFile } from './share/sentStore'

// The two tabs are real links, so /receive/<code> links and QR codes open the Receive tab,
// and refresh and Back keep the tab. They are only styled as tabs.
// (The UI says send and receive; the code keeps the API's words, share and claim. See the spec's glossary.)
// The selected tab is a raised white button with a border; the other one lights up under the mouse,
// so both read as things to press.
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-4 text-base font-semibold transition-colors ${
    isActive ? 'border-line bg-paper text-ink shadow-md' : 'border-transparent text-muted hover:bg-paper/60 hover:text-ink'
  }`

/** A small arrow in each tab: up and out for Share, down and in for Receive. Decorative. */
function TabArrow({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {direction === 'up' ? <path d="M12 19V6M6.5 11.5 12 6l5.5 5.5" /> : <path d="M12 5v13M6.5 12.5 12 18l5.5-5.5" />}
    </svg>
  )
}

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
    // page-glow: the soft cobalt light behind the tool (index.css).
    <div className="page-glow min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 pt-6">
        <span className="flex items-center gap-2 font-mono text-lg font-medium tracking-tight">
          {/* The same ticket-and-bolt mark as the favicon. The word next to it names the brand, so the mark is decorative. */}
          <svg aria-hidden="true" viewBox="0 0 32 32" className="h-7 w-7">
            <path className="fill-signal" d="M5 6h22a2 2 0 0 1 2 2v5a3 3 0 0 0 0 6v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a3 3 0 0 0 0-6V8a2 2 0 0 1 2-2z" />
            <path className="fill-white" d="M17.5 9 11 17.5h4.5L14 23l7-8.5h-4.6z" />
          </svg>
          FlashShare
        </span>
        <UserMenu />
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-6 pb-16 sm:pt-10">
        {/* The page's one h1. Each tab's own title (Share a file, Receive a file) is an h2 under it. */}
        <h1 className="mx-auto mb-6 max-w-xl text-2xl leading-tight font-semibold tracking-tight text-balance sm:mb-8 sm:text-center sm:text-3xl">
          Get a file off any computer, without logging into anything
        </h1>
        {/* The tool keeps its narrower column; the selling points below may spread wider. */}
        <div className="mx-auto max-w-xl">
          <nav aria-label="Share or receive" className="mb-5 flex gap-1 rounded-xl border border-line bg-tab p-1">
            <NavLink to="/" end className={tabClass}><TabArrow direction="up" />Share file</NavLink>
            <NavLink to="/receive" className={tabClass}><TabArrow direction="down" />Receive file</NavLink>
          </nav>
          <Routes>
            <Route path="/" element={<SharePage result={shareResult} onResult={handleShareResult} api={api} />} />
            <Route path="/receive" element={<ClaimPage api={api} onClaimed={historyChanged} />} />
            <Route path="/receive/:code" element={<ClaimPage api={api} onClaimed={historyChanged} />} />
          </Routes>
        </div>
        <SellingPoints />
        <div className="mx-auto max-w-xl">
          <HistoryPanel refreshKey={historyVersion} api={api} />
        </div>
      </main>
    </div>
  )
}
