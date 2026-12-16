import type { FileKind } from '../utils/fileKind'

// A page with a folded corner, and a small mark inside for the kind of file.
// One stroke style for all of them, drawn for a 48 × 48 box.
const MARKS: Record<FileKind, React.ReactNode> = {
  image: (
    <>
      <circle cx="19" cy="24" r="2.5" />
      <path d="M13 36l7-7 4 4 5-6 6 9z" strokeLinejoin="round" />
    </>
  ),
  video: <path d="M20 23v12l10-6z" strokeLinejoin="round" />,
  audio: (
    <>
      <path d="M22 34V23l9-2v10" strokeLinejoin="round" />
      <circle cx="19.5" cy="34" r="2.5" />
      <circle cx="28.5" cy="31" r="2.5" />
    </>
  ),
  pdf: <path d="M15 27h18M15 32h18M15 37h10" />,
  archive: <path d="M24 12v3m0 3v3m0 3v3m-3 3h6v6h-6z" strokeLinejoin="round" />,
  spreadsheet: <path d="M14 24h20v13H14zM14 30.5h20M21 24v13M28 24v13" strokeLinejoin="round" />,
  slides: <path d="M14 24h20v11H14zM24 35v3M20 38h8" strokeLinejoin="round" />,
  document: <path d="M15 24h18M15 29h18M15 34h12" />,
  code: <path d="M20 26l-5 5 5 5M28 26l5 5-5 5" strokeLinejoin="round" />,
  other: null,
}

// Read out by screen readers, so the file type is announced along with its name.
const LABELS: Record<FileKind, string> = {
  image: 'Image file', video: 'Video file', audio: 'Audio file', pdf: 'PDF file', archive: 'Archive',
  spreadsheet: 'Spreadsheet', slides: 'Slides', document: 'Document', code: 'Code file', other: 'File',
}

/** The icon for a kind of file. */
export default function FileIcon({ kind }: { kind: FileKind }) {
  return (
    <svg
      role="img"
      aria-label={LABELS[kind]}
      viewBox="0 0 48 48"
      className="h-14 w-14 text-signal"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <path d="M11 6h18l9 9v27a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" strokeLinejoin="round" />
      <path d="M29 6v9h9" strokeLinejoin="round" />
      {kind === 'pdf' && (
        <text x="24" y="21" textAnchor="middle" fontSize="7" fontWeight="600" fill="currentColor" stroke="none">PDF</text>
      )}
      {MARKS[kind]}
    </svg>
  )
}
