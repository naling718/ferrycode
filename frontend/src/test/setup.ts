import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has the <dialog> element but not its methods. This stand-in only opens and closes it;
// real browsers also trap focus and dim the page, which tests can't see anyway.
// (Escape in a real browser fires a "cancel" event; tests fire that event themselves.)
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.open) return
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

afterEach(() => {
  cleanup()
  // A login in one test must not leak into the next.
  globalThis.sessionStorage?.clear()
})
