/**
 * Saves a file the page has downloaded (D2 in the spec). A plain link can't do it here, because the
 * download is a POST and may need a login token. So: put the bytes behind a temporary object URL,
 * click a hidden <a download> pointing at it, then free the memory.
 */
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // Give the browser a moment to start the download before the URL stops working.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
