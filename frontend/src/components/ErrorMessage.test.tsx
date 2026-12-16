import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ErrorMessage from './ErrorMessage'

describe('ErrorMessage', () => {
  it('shows the message as an alert', () => {
    render(<ErrorMessage message="Too many requests" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Too many requests')
  })

  it('shows nothing without a message', () => {
    render(<ErrorMessage message={null} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
