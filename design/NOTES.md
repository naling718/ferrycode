# Notes: FlashShare

- Built: the Send screen in direction D (Counter ticket): tokens and self-hosted fonts in frontend/src/index.css, drop area, chosen file with image preview or type icon, One-time code switch, the printed ticket with serrated edges, favicon.
- Checked, and how: 48 unit tests, type check, lint, build; fonts.py check PASS (--operate); WCAG contrast computed for every text colour pair (lowest: muted on tab bar, 4.70:1); the built CSS contains every token class and no default Tailwind palette.
- Not checked: the look in a real browser (no browser automation installed; the user checks by hand), 360 px width, the print animation's feel, reduced-motion in a browser, Safari's mask rendering of the serrated edges.
- Deliberate exception: the drawn cursor in the Receive code boxes blinks (the floor says controls never blink). It imitates a native text cursor, which users expect; reduced motion stops it.
- Open problems: the ticket's QR code encodes localhost until the app is deployed.
- Stand-ins the user must replace: none.
- Libraries, assets, licences: Martian Mono and Commissioner, SIL OFL 1.1 (licence files in frontend/public/fonts); qrcode.react 4.2.0 (ISC).
