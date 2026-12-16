import { NavLink, Route, Routes } from 'react-router'
import ClaimPage from './pages/ClaimPage.tsx'
import HistoryPage from './pages/HistoryPage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import SharePage from './pages/SharePage.tsx'
import RegisterPage from './pages/RegisterPage.tsx'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'font-semibold text-blue-700' : 'text-gray-600 hover:text-gray-900'

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b bg-white">
        <nav className="mx-auto flex max-w-3xl items-center gap-6 p-4">
          <span className="text-lg font-bold">Lightstream</span>
          <NavLink to="/" end className={navLinkClass}>Share</NavLink>
          <NavLink to="/claim" className={navLinkClass}>Claim</NavLink>
          <NavLink to="/history" className={navLinkClass}>History</NavLink>
          <NavLink to="/login" className={({ isActive }) => `ml-auto ${navLinkClass({ isActive })}`}>Log in</NavLink>
          <NavLink to="/register" className={navLinkClass}>Sign up</NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl p-4">
        <Routes>
          <Route path="/" element={<SharePage />} />
          <Route path="/claim" element={<ClaimPage />} />
          <Route path="/claim/:code" element={<ClaimPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </main>
    </div>
  )
}
