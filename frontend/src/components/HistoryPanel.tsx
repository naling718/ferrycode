import { useAuth } from '../auth/AuthContext'

/** The bottom of the page, under both tabs. The History step fills in the logged-in part. */
export default function HistoryPanel() {
  const { user, checking, openAuthDialog } = useAuth()
  if (checking) return null

  return (
    <section aria-labelledby="history-heading" className="mt-10">
      <h2 id="history-heading" className="mb-3 text-sm font-semibold text-muted">History</h2>
      {user ? (
        <p className="rounded-2xl bg-paper p-5 text-sm text-muted shadow-sm">Your history will appear here.</p>
      ) : (
        <button
          type="button"
          onClick={openAuthDialog}
          className="w-full rounded-2xl border-[1.5px] border-dashed border-line-strong px-5 py-4 text-sm font-semibold text-signal hover:bg-paper"
        >
          Log in to save your file history
        </button>
      )}
    </section>
  )
}
