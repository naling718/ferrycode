import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import FileIcon from './FileIcon'

describe('FileIcon', () => {
  it('names the kind of file for screen readers and shows the extension', () => {
    render(<FileIcon file={{ name: 'Essay.docx', type: '' }} />)
    const icon = screen.getByRole('img', { name: 'Document' })
    expect(icon).toHaveTextContent('DOCX')
  })

  it('uses the browser-reported type when the name has no extension', () => {
    render(<FileIcon file={{ name: 'scan', type: 'application/pdf' }} />)
    expect(screen.getByRole('img', { name: 'PDF file' })).toHaveTextContent('FILE')
  })

  it('takes a size from the caller', () => {
    render(<FileIcon file={{ name: 'a.zip', type: '' }} className="h-10 w-10" />)
    expect(screen.getByRole('img', { name: 'Archive' })).toHaveClass('h-10', 'w-10')
  })
})
