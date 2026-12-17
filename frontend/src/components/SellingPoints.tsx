// Every claim here must be true of the backend: codes stop working after 10 minutes (or one download
// for One-time codes). It says "the code stops working", not "the file is deleted": a logged-in
// sender's file stays in their History for 7 days.
const POINTS = [
  {
    title: 'Skip the email-to-yourself',
    text: 'No signing in to email or chat apps, no adding contacts. Just a code.',
    // a laptop
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="11" rx="1.5" />
        <path d="M2 19h20" />
      </>
    ),
  },
  {
    title: 'Easy to receive',
    text: 'Type 4 characters, scan the QR code, or open the link.',
    // a QR code
    icon: (
      <>
        <rect x="4" y="4" width="6" height="6" rx="1" />
        <rect x="14" y="4" width="6" height="6" rx="1" />
        <rect x="4" y="14" width="6" height="6" rx="1" />
        <path d="M14 14h2v2M20 14v.01M14 20h.01M17 17h3v3" />
      </>
    ),
  },
  {
    title: 'Gone in 10 minutes',
    text: 'The code stops working after 10 minutes, or after one download if you choose.',
    // a stopwatch
    icon: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2.5h6" />
      </>
    ),
  },
]

/** Why FlashShare: three points under the tool, side by side on wide screens and stacked on phones; the icon sits left of its words. */
export default function SellingPoints() {
  return (
    <section aria-labelledby="why-heading" className="mx-auto mt-12 max-w-4xl">
      {/* Read out by screen readers as the section's title; on screen the three points speak for themselves. */}
      <h2 id="why-heading" className="sr-only">Why FlashShare</h2>
      <ul className="grid gap-6 sm:grid-cols-3">
        {POINTS.map((point) => (
          <li key={point.title} className="flex items-center gap-3.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-10 w-10 shrink-0 rounded-xl bg-paper p-2 text-signal shadow-sm"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {point.icon}
            </svg>
            <div>
              <h3 className="font-semibold">{point.title}</h3>
              <p className="mt-0.5 text-sm text-muted">{point.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
