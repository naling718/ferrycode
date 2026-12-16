/**
 * An error from the server (or the connection) that the user must see: plain red text, no box.
 * role="alert" makes screen readers read it out as soon as it appears.
 * Messages about one form field are shown under that field instead (see AuthDialog's FieldError).
 */
export default function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="text-sm text-error">
      {message}
    </p>
  )
}
