# Direction: D · Counter ticket

- Idea in one sentence: you hand a file over a counter and get a printed ticket back.
- The world (materials, art style, what the buttons and edges are made of): white ticket paper on a cool grey counter; serrated receipt edges; dashed perforations; one cobalt stamp colour.
- Refuses (the default this category always ships): a white page with a big blue upload button, and the cream-paper-plus-serif "crafted" look.
- Opening: other (a tool: the drop area is the first thing, no hero).
- First screen: brand, the Send/Receive tabs, the drop area with a round + icon, the One-time code switch, the Send button.
- Pictures (file names, or where they come from and how many): none; authored SVG icons (plus, file types), the user's own image as a preview.
- Story beats:
  1. Empty: the drop area invites a file.
  2. File chosen: the file (preview or type icon) takes the drop area's place.
  3. Sent: the ticket prints down with the code, timer, details and QR.
- Signature moment: the ticket printing down out of its top edge.
- Transitions: ticket print about 400 ms, ease-out `cubic-bezier(0.23, 1, 0.32, 1)`; Copied tick 150 ms. Reduced motion: no movement.
- Type: display = Martian Mono (the code, sizes, timer: data people read or type), loud = Commissioner 600 (buttons, tabs), reading = Commissioner 400.
- Font links (one per Fontshare family; a combined link loads only the first): self-hosted from Google Fonts files, both OFL.
- Colour: ground = #ECEFF3, paper = #FFFFFF, ink = #15181E, muted = #5B6270, line = #C9CFD8, signal = cobalt #2F55D4, error = #B42318.
- Sound: none.
- Level and mode: level 1-2, Operate (an app screen).
- Builder reads: references/floor.md, references/motion.md, references/product-ui.md
