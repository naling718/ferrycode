import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FilePreview from './FilePreview'

describe('FilePreview', () => {
  // jsdom has no object URLs, so the test supplies them.
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows a thumbnail for an image and frees it afterwards', () => {
    const { unmount } = render(<FilePreview file={new File(['x'], 'cat.png', { type: 'image/png' })} />)

    expect(screen.getByRole('img', { name: 'Preview of cat.png' })).toHaveAttribute('src', 'blob:preview')
    expect(screen.queryByRole('img', { name: 'Image file' })).not.toBeInTheDocument()
    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('shows the file kind icon for other files', () => {
    render(<FilePreview file={new File(['x'], 'essay.pdf', { type: 'application/pdf' })} />)

    expect(screen.getByRole('img', { name: 'PDF file' })).toBeInTheDocument()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })
})
