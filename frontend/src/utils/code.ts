// Codes use these 32 characters: no I, O, 0 or 1, which are easy to mix up (same list as the backend).
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 4

/** Uppercases, removes spaces and anything outside the alphabet, and stops at 4 characters. */
export function cleanCode(typed: string): string {
  return [...typed.toUpperCase()].filter((char) => CODE_ALPHABET.includes(char)).join('').slice(0, CODE_LENGTH)
}
