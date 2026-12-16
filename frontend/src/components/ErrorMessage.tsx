/** An error the user must see. role="alert" makes screen readers read it out as soon as it appears. */
export default function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-xl bg-error-soft px-4 py-3 text-sm text-error">
      {message}
    </p>
  )
}
