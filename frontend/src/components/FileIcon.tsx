import { extensionLabel, fileKind, type FileKind } from '../utils/fileKind'

// Tailwind only generates classes it can find written out in full, so each colour is spelled out here
// rather than built as `fill-kind-${kind}`.
const LABEL_COLOURS: Record<FileKind, string> = {
  pdf: 'fill-kind-pdf', document: 'fill-kind-document', spreadsheet: 'fill-kind-spreadsheet',
  slides: 'fill-kind-slides', archive: 'fill-kind-archive', image: 'fill-kind-image', video: 'fill-kind-video',
  audio: 'fill-kind-audio', code: 'fill-kind-code', other: 'fill-kind-other',
}

// Read out by screen readers, so the file type is announced along with its name.
const LABELS: Record<FileKind, string> = {
  image: 'Image file', video: 'Video file', audio: 'Audio file', pdf: 'PDF file', archive: 'Archive',
  spreadsheet: 'Spreadsheet', slides: 'Slides', document: 'Document', code: 'Code file', other: 'File',
}

type FileIconProps = {
  /** The file's name, and its MIME type when the browser knows it (an empty string when it doesn't). */
  file: { name: string; type: string }
  /** Size classes. Defaults to 56 px, the size on Share and Receive. */
  className?: string
}

/**
 * A page with a folded corner and a coloured label showing the file's extension, in the style
 * file managers use. The colour shows the kind of file; the label shows the exact extension.
 */
export default function FileIcon({ file, className = 'h-14 w-14' }: FileIconProps) {
  const kind = fileKind(file)
  return (
    <svg role="img" aria-label={LABELS[kind]} viewBox="0 0 48 48" className={className}>
      <path
        d="M10 4h20l10 10v28a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"
        className="fill-paper stroke-line-strong"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M30 4v8a2 2 0 0 0 2 2h8" className="fill-ground stroke-line-strong" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="4" y="25" width="31" height="12" rx="2" className={LABEL_COLOURS[kind]} />
      <text
        x="19.5"
        y="33.6"
        textAnchor="middle"
        fontSize="7.4"
        fontWeight="700"
        letterSpacing="-0.2"
        className="fill-white font-mono"
      >
        {extensionLabel(file.name)}
      </text>
    </svg>
  )
}
