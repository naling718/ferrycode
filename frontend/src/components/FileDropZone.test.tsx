import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import FileDropZone from './FileDropZone'

const file = new File(['hello'], 'notes.txt', { type: 'text/plain' })

describe('FileDropZone', () => {
  it('reports a file chosen with the picker', async () => {
    const onFiles = vi.fn()
    render(<FileDropZone onFiles={onFiles} />)

    await userEvent.upload(screen.getByLabelText(/Click to browse/), file)

    expect(onFiles).toHaveBeenCalledWith([file])
  })

  it('reports dropped files', () => {
    const onFiles = vi.fn()
    render(<FileDropZone onFiles={onFiles} />)

    fireEvent.drop(screen.getByText(/Click to browse/), { dataTransfer: { files: [file] } })

    expect(onFiles).toHaveBeenCalledWith([file])
  })

  it('takes the focus when asked to', () => {
    render(<FileDropZone onFiles={vi.fn()} autoFocus />)
    expect(screen.getByLabelText(/Click to browse/)).toHaveFocus()
  })
})
