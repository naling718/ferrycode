import { NavLink, Route, Routes } from 'react-router'
import ClaimPage from './pages/ClaimPage.tsx'
import SharePage from './pages/SharePage.tsx'

// The two tabs are real links, so /claim/<code> links and QR codes open the Claim tab,
// and refresh and Back keep the tab. They are only styled as tabs.
const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex-1 rounded-md px-4 py-2 text-center font-medium ${
    isActive ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
  }`

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-2xl items-center p-4">
          <span className="text-lg font-bold">TossShare</span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl p-4">
        <nav aria-label="Share or claim" className="mb-6 flex gap-1 rounded-lg bg-gray-200 p-1">
          <NavLink to="/" end className={tabClass}>Share File</NavLink>
          <NavLink to="/claim" className={tabClass}>Claim File</NavLink>
        </nav>
        <Routes>
          <Route path="/" element={<SharePage />} />
          <Route path="/claim" element={<ClaimPage />} />
          <Route path="/claim/:code" element={<ClaimPage />} />
        </Routes>
      </main>
    </div>
  )
}
