import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import ClaimPage from './pages/ClaimPage.tsx'
import SharePage, { type SentFile } from './pages/SharePage.tsx'

// The two tabs are real links, so /receive/<code> links and QR codes open the Receive tab,
// and refresh and Back keep the tab. They are only styled as tabs.
// (The UI says send and receive; the code keeps the API's words, share and claim. See the spec's glossary.)
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 flex-1 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-colors ${
    isActive ? 'bg-paper text-ink shadow-sm' : 'text-muted hover:text-ink'
  }`

export default function App() {
  // Kept here, above the tabs, so a send result survives switching to Receive and back.
  const [shareResult, setShareResult] = useState<SentFile | null>(null)

  return (
    <div className="min-h-screen">
      <header className="mx-auto max-w-xl px-4 pt-6">
        <span className="font-mono text-lg font-medium tracking-tight">FlashShare</span>
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-16">
        <nav aria-label="Send or receive" className="mb-5 flex gap-1 rounded-xl bg-tab p-1">
          <NavLink to="/" end className={tabClass}>Send file</NavLink>
          <NavLink to="/receive" className={tabClass}>Receive file</NavLink>
        </nav>
        <Routes>
          <Route path="/" element={<SharePage result={shareResult} onResult={setShareResult} />} />
          <Route path="/receive" element={<ClaimPage />} />
          <Route path="/receive/:code" element={<ClaimPage />} />
        </Routes>
      </main>
    </div>
  )
}
