import { describe, expect, it } from 'vitest'
import { loadSent, saveSent, type SentFile } from './sentStore'

const sent: SentFile = {
  share: { claimCode: 'K7PQ', expiresAt: '2026-12-17T10:10:00Z', mode: 'ONCE' },
  fileName: 'notes.txt',
  size: 5,
}

describe('sentStore', () => {
  it('saves the last share and loads it back', () => {
    saveSent(sent)
    expect(loadSent()).toEqual(sent)
  })

  it('clears it when given null', () => {
    saveSent(sent)
    saveSent(null)
    expect(loadSent()).toBeNull()
  })

  it.each([
    ['not JSON', '{oops'],
    ['the wrong shape', JSON.stringify({ code: 'K7PQ' })],
    ['an unknown mode', JSON.stringify({ ...sent, share: { ...sent.share, mode: 'TWICE' } })],
    ['a date that is not a date', JSON.stringify({ ...sent, share: { ...sent.share, expiresAt: 'soon' } })],
  ])('treats %s as nothing, instead of crashing the page', (_, raw) => {
    sessionStorage.setItem('flashshare.lastShare', raw)
    expect(loadSent()).toBeNull()
  })
})
