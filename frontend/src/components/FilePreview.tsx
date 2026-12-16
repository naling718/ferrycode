import { useEffect, useRef, useState } from 'react'
import { canPreview, fileKind } from '../utils/fileKind'
import FileIcon from './FileIcon'

/**
 * A thumbnail for images the browser can draw, otherwise the icon for the file's kind.
 * The image is shown straight from the user's computer through a temporary object URL: nothing is uploaded.
 */
export default function FilePreview({ file }: { file: File }) {
  const imageRef = useRef<HTMLImageElement>(null)
  // The file whose image failed to load (for example a corrupt PNG). Comparing with the current file
  // means a new file automatically gets a fresh try.
  const [brokenFile, setBrokenFile] = useState<File | null>(null)
  const showImage = canPreview(file) && brokenFile !== file

  // The object URL lives outside React, so an effect creates it, puts it on the <img>,
  // and frees the memory when the file changes or the preview disappears.
  useEffect(() => {
    const image = imageRef.current
    if (!showImage || !image) return
    const url = URL.createObjectURL(file)
    image.src = url
    return () => URL.revokeObjectURL(url)
  }, [file, showImage])

  if (!showImage) return <FileIcon kind={fileKind(file)} />
  return (
    <img
      ref={imageRef}
      alt={`Preview of ${file.name}`}
      onError={() => setBrokenFile(file)}
      className="h-24 w-24 rounded-lg border border-line object-cover"
    />
  )
}
