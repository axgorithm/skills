---
name: alignment
description: Audit and fix UI alignment - that everything meant to be centered is actually centered, that components follow the margins (gutters) set by the layout above them instead of inventing their own, and that margins use the same values at every screen size. Measures the rendered page at several widths and checks the code, then fixes at the level that owns the spacing. Use when the user says something looks off-center, misaligned, crooked or "not lined up", edges or margins don't match, spacing differs between mobile and desktop, or asks for an alignment, spacing or margin check or pass on a page or component.
---

# Alignment

Check that the UI lines up, and fix what doesn't. Three rules, in this order:

1. **Centered means centered.** Anything laid out to be centered (text, icons in buttons, titles in bars, dialogs, empty states, badges) has its visual center on the center of the box it is meant to be centered in, within 1px. That box is the *visible* one: a button's background, the header bar, the card, the page. Not just whatever wrapper happens to hold it.
2. **Margins come from above.** The nearest layout container (page, section, card, dialog, list) owns the gutter: the space between its edge and its content. Everything inside follows it: left and right edges sit on that container's content edge. Components don't add their own outer margin or extra padding to shift away from it. A full-width child (a band, header, image) may bleed to the edge, but the content inside it goes back onto the same gutter as the parent.
3. **Margins are the same at every screen size.** A gutter has one value at every breakpoint: no `px-4 md:px-6 lg:px-8`, no media queries or `clamp()`/`vw` that change margins or container padding. Wide screens get a max-width container that centers, not a bigger margin.

All spacing values come from the project's spacing scale (tokens, Tailwind scale, CSS variables). An off-scale value (`13px`, `mt-[7px]`) is almost always a manual nudge covering up a rule above.

## Workflow

### 1. Scope and spacing owners
- Work on what the user named (a page, a component, the current diff). If unclear, ask once.
- Find the layout owners: the app shell, page/section wrappers, `Container`/`Layout` components, card and dialog components, and the spacing tokens or Tailwind config. Read them.
- Write down the gutters in a few lines, e.g. *page gutter 24px (`px-6`), card padding 16px, dialog padding 24px*. If the project uses several values for the same role, take the most common one as the standard and tell the user which one you picked.

### 2. Code pass
Search the scoped files for these, and read each hit in context (adapt to the styling approach: Tailwind, CSS/SCSS, CSS-in-JS, React Native styles...):

| Look for | Example | Usually means |
|---|---|---|
| Breakpoint-prefixed margin/padding | `md:px-8`, `lg:mx-12`, `sm:p-6` | Rule 3: gutter changes with screen size |
| Media/container queries setting margin or padding | `@media (min-width: 768px) { .wrap { padding: 0 40px } }` | Rule 3 |
| Fluid margins | `padding-inline: clamp(1rem, 4vw, 3rem)`, `margin: 0 5vw` | Rule 3 |
| Outer margin on a reusable component's root | `<Card className="mx-4">` inside its own file | Rule 2: the parent should place it |
| Padding added on top of the parent's gutter | a section with `px-6` inside a page with `px-6` | Rule 2: double gutter |
| Negative margins | `-mx-4`, `margin-left: -2px` | Rule 2: fine for a deliberate full bleed that re-pads to the gutter; otherwise a nudge |
| Arbitrary/off-scale values | `ml-[3px]`, `padding-left: 13px` | Nudge hiding a real cause |
| Asymmetric padding on a centered thing | `pl-3 pr-4` on a button, `padding: 8px 20px 8px 12px` | Rule 1 |
| `justify-between` with three children where the middle one is a title | header: back button, title, actions | Rule 1: middle is only centered when both sides are equally wide |
| `left: 50%` / `left-1/2` without `translate(-50%)` | badges, tooltips | Rule 1 |
| `100vw` widths | `w-screen` on content | Ignores the scrollbar, so content shifts off center on desktop |

### 3. Render pass
Measure the real thing at widths matching the project's breakpoints (default **375, 768, 1280, 1920**). Use whatever this environment offers, best first:

1. **A browser or preview tool you can drive** (resize + evaluate JS + screenshot): for each width, resize, evaluate the whole of [`scripts/measure.js`](scripts/measure.js) in the page and take a screenshot. Set `window.__ALIGN_ROOT = '<selector>'` first to scope it to one component.
2. **No browser tool, but Node:** run [`scripts/check.mjs`](scripts/check.mjs), which does all widths at once with Playwright and adds a cross-width comparison:
   ```sh
   node <skill-dir>/scripts/check.mjs http://localhost:3000/page --widths 375,768,1280,1920 --shots <scratch>/align-shots [--root "<selector>"]
   ```
   It finds Playwright from the current directory. If the project doesn't have it, run it from a scratch folder after `npm i playwright-core` (it uses Playwright's Chromium, or else the installed Chrome).
3. **Nothing can render the app:** do the code pass only, and say clearly that nothing was measured.

You need the app running. Start its dev server if it isn't (and stop it afterwards if you started it). For a component outside any page, use the project's Storybook or similar if there is one.

How to read the report:
- `centering[]`: `offset` is how far (px) the thing is from the center of its container's content box; `frameOffset` is the distance from the center of the visible frame (button background, card, page). `offset ≈ 0` with `frameOffset ≠ 0` means it is centered in the wrong box: asymmetric padding, unequal siblings, or a wrapper that isn't centered itself.
- `edges[]`: per visible frame, the shared `left`/`right` edge, the `gutter` (the declared padding and margin producing it) and other edges seen. `nearMisses` are items 1-12px off the shared edge: almost always bugs. `parentMismatch` is a full-width child whose content edge differs from its parent's (rule 2). `asymmetric` means left and right gutters differ.
- `gutterChanges` (from `check.mjs`; or compare `edges[].gutter` across your runs yourself): page-wide frames whose gutter differs between widths (rule 3).
- `overflowX`: the page scrolls sideways at this width, which pulls everything off center. Fix that first.

The script is a measuring aid, not a judge. Confirm every finding on the screenshot or in the code before calling it a bug: something deliberately offset (an indented list, a hanging icon, a decorative element) is not a bug. Also look at the screenshots for what geometry can't catch: optical centering (a play triangle, icon-plus-label, text whose glyphs sit high in their line box).

### 4. Report
List findings grouped by rule, worst first. For each: **where** (`file:line` and the element), **what was measured** (e.g. *title is 18px right of center in the header at 375px*), **cause** and **fix**. Merge duplicates: one cause that shows up at four widths is one finding. End with a one-line count per rule.

If the user only asked for a check or audit, stop here. Otherwise continue.

### 5. Fix at the level that owns the spacing
- Fix the cause, not the symptom. If a child is 4px off the page edge, the fix is usually removing the child's own padding or margin, not adding `-ml-1`.
- Gutters live on the layout container; children get none. If several pages repeat the same gutter, they should share one container or token, but only refactor that far if the user wants it.
- Responsive gutters become the single standard value at every width.
- Common centering fixes:
  - Title between unequal sides: `grid-template-columns: 1fr auto 1fr` (side items `justify-self: start` / `end`), not `justify-between`.
  - Absolutely positioned: `left: 50%; transform: translateX(-50%)`, or `inset-inline: 0; margin-inline: auto; width: fit-content`.
  - Icon + label buttons: symmetric padding. If an icon must stay on one side, balance it (an equal-width spacer on the other side, or center the label alone).
  - `100vw` → `100%`, and `scrollbar-gutter: stable` if layout jumps when a scrollbar appears.
  - Vertical: `display: block` on inline SVGs/images (removes the baseline gap), `align-items: center`, not line-height tricks.
- Use the project's existing tokens, components and styling approach. Keep the diff focused on alignment.
- **Re-measure** at every width afterwards and show that the findings are gone (and that nothing new appeared).

## Rules
- **Measure before you claim.** Never report "off by N px" from reading code alone. Say *likely* and mark it as unmeasured.
- **Fix causes at the owner.** No compensating nudges (`-mt-px`, `ml-[3px]`, magic `translate`) unless it really is optical centering, and then add a comment saying so.
- **Don't change the design.** Alignment fixes move things onto the existing grid and gutters; they don't change sizes, colors, content or the layout structure. If the right fix needs a design decision (e.g. which of two gutter values is the standard), ask.
- **Don't change intentional asymmetry** (sidebars, hanging punctuation, indented hierarchy, deliberate full bleed) because the script flagged it. Mention it if unsure.
- **Respect writing direction.** In RTL layouts, "start" is the right edge.
