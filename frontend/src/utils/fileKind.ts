export type FileKind =
  | 'image' | 'video' | 'audio' | 'pdf' | 'archive' | 'spreadsheet' | 'slides' | 'document' | 'code' | 'other'

const BY_EXTENSION: Record<string, FileKind> = {
  pdf: 'pdf',
  zip: 'archive', rar: 'archive', '7z': 'archive', tar: 'archive', gz: 'archive', tgz: 'archive',
  xls: 'spreadsheet', xlsx: 'spreadsheet', csv: 'spreadsheet', ods: 'spreadsheet', numbers: 'spreadsheet',
  ppt: 'slides', pptx: 'slides', key: 'slides', odp: 'slides',
  doc: 'document', docx: 'document', odt: 'document', pages: 'document', rtf: 'document', txt: 'document', md: 'document',
  js: 'code', ts: 'code', tsx: 'code', jsx: 'code', java: 'code', py: 'code', c: 'code', cpp: 'code', cs: 'code',
  go: 'code', rs: 'code', rb: 'code', php: 'code', html: 'code', css: 'code', json: 'code', xml: 'code',
  yml: 'code', yaml: 'code', sql: 'code', sh: 'code',
  heic: 'image', heif: 'image',
}

/**
 * What kind of file this is, for picking an icon. The browser's MIME type wins for media;
 * the extension decides the rest, because browsers often report an empty or generic type.
 */
export function fileKind(file: Pick<File, 'name' | 'type'>): FileKind {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  if (file.type.startsWith('audio/')) return 'audio'
  if (file.type === 'application/pdf') return 'pdf'
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : ''
  return BY_EXTENSION[extension] ?? 'other'
}

/** Images a browser can draw in an <img>. HEIC, from iPhones, is an image but most browsers can't show it. */
export function canPreview(file: Pick<File, 'type'>): boolean {
  return ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml'].includes(file.type)
}

/** The short label on a file icon: the extension in capitals, at most 4 letters, or "FILE" when there is none. */
export function extensionLabel(name: string): string {
  const dot = name.lastIndexOf('.')
  const extension = dot > 0 ? name.slice(dot + 1) : ''
  return (extension || 'file').slice(0, 4).toUpperCase()
}
