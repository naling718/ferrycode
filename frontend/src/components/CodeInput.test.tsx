import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { cleanCode } from '../utils/code'
import CodeInput from './CodeInput'

describe('cleanCode', () => {
  it.each([
    ['k7pq', 'K7PQ'],
    [' k7 p q ', 'K7PQ'],
    ['IO01', ''],
    ['K7-PQ!', 'K7PQ'],
    ['K7PQX', 'K7PQ'],
  ])('turns %j into %j', (typed, cleaned) => {
    expect(cleanCode(typed)).toBe(cleaned)
  })
})

describe('CodeInput', () => {
  function Harness() {
    const [code, setCode] = useState('')
    return <CodeInput value={code} onChange={setCode} />
  }

  it('cleans what the user types', async () => {
    render(<Harness />)
    const input = screen.getByLabelText('Enter the 4-character code')

    await userEvent.type(input, 'k7 pq')

    expect(input).toHaveValue('K7PQ')
  })

  it('explains a refused character only when one is typed', async () => {
    render(<Harness />)
    const input = screen.getByLabelText('Enter the 4-character code')
    expect(screen.queryByText('Codes never use I, O, 0 or 1.')).not.toBeInTheDocument()

    await userEvent.type(input, 'K0')
    expect(input).toHaveValue('K')
    expect(screen.getByText('Codes never use I, O, 0 or 1.')).toBeInTheDocument()

    await userEvent.type(input, '7')
    expect(screen.queryByText('Codes never use I, O, 0 or 1.')).not.toBeInTheDocument()
  })

  it('takes a pasted code', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByLabelText('Enter the 4-character code'))

    await user.paste('k7pq')

    expect(screen.getByLabelText('Enter the 4-character code')).toHaveValue('K7PQ')
  })
})
