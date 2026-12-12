---
name: declutter
description: Propose 3-4 distinct ways to make an existing UI element clearer, calmer and more refined while keeping its core UX intact, shown as visual HTML/image previews, then implement the one the user picks. Use when the user dislikes a current UI/UX implementation, says a component feels cluttered, busy, noisy, too detailed or "off", asks to simplify, clean up or refine an element, or asks for design options or alternatives for something that already exists.
---

# Declutter

The user is unhappy with an existing piece of UI. Your job is to give them a few genuinely different, simpler directions to choose from, not to quietly redesign it your way.

The goal of every option is the same: **clearer, less detailed, more refined, same core UX.** Less, not more.

## Workflow

### 1. Find and read the element
- Locate the component(s), styles and any design tokens or component library the project uses. Read them; don't guess from the name.
- If you can see the running UI (screenshot, browser or preview tool), look at it. Otherwise reconstruct it from the code.
- If it is unclear which element the user means, ask once, briefly.

### 2. Write down the core UX contract
In 3-6 bullets, state what must survive every option:
- What the user comes here to do (the primary task and primary action)
- The information they need to do it
- Every state it has: empty, loading, error, disabled, selected, overflow/long content
- Keyboard, focus and screen-reader behavior

This is the line you don't cross. Show it to the user so they can correct it.

### 3. Diagnose the noise
List the specific things that make it feel heavy, pointing at the actual code. Typical culprits:
- Competing emphasis: several things bold, colored or large at once; more than one "primary"
- Chrome: borders, dividers, shadows, backgrounds and boxes stacked inside each other
- Redundancy: labels repeating headings, icons repeating text, helper text nobody reads
- Density: everything visible at once even though most of it is rarely needed
- Inconsistency: spacing, radii, type sizes or colors that don't follow the project's scale

### 4. Generate 3-4 options, each a different strategy
Each option must change the element in a different *way*, not just nudge padding. Pick from these strategies (or combine two):

| Strategy | Idea |
|---|---|
| **Reduce** | Remove or merge elements that don't earn their place |
| **Re-hierarchy** | One clear primary; demote everything else in weight, size or color |
| **Progressive disclosure** | Show the essentials; tuck secondary details behind hover, expand, a menu or a details view |
| **Regroup** | Change layout or grouping so related things sit together and the eye has one path |
| **Quiet chrome** | Keep the structure, strip borders/boxes/shadows; let spacing and alignment do the work |
| **Inline / contextual** | Move actions or info to where and when they are needed |

At least one option should be conservative (small diff, low risk) and at least one bolder.

### 5. Show visual previews
The user decides by looking, so every option needs a real visual preview. **Never use ASCII wireframes or text-only descriptions as the preview.**

Build **one standalone HTML comparison page** with *Current* first, then every option, labeled with its name:
- Make it look like the real thing: copy the project's actual colors, fonts, spacing, radii and icons (read the tokens, Tailwind config or CSS). If the project uses Tailwind, load it from a CDN in the page; otherwise inline the relevant CSS.
- Use realistic content from the app (real labels, plausible data), including one tricky state if relevant (long text, empty, error).
- Put options side by side on wide screens and stacked on narrow ones, at the element's real size.
- Save it outside the project repo (a temp or scratch folder), so it never ends up in a commit.

Then show it, using the best thing this environment offers:
1. If you can display HTML or images inline (a preview/render tool, an artifact, or an image you can embed in your reply), show it right there.
2. If you have a browser or screenshot tool, also capture a PNG of each option (or of the whole page) and show those images.
3. Otherwise open the page in the user's browser (`open <file>` on macOS, `xdg-open` on Linux) and give its full path.

Alongside the preview, for each option give:
- **Name** and the strategy in one sentence
- **What changes**: removed / hidden / restyled / moved, as a short list
- **What stays**: confirm the core UX contract still holds, and call out anything that becomes one click further away
- **Trade-off** and **effort** (S / M / L)

End with your recommendation and why, in two or three sentences. Then **stop and let the user choose**. They may also mix parts of options.

### 6. Implement the chosen option
- Use the project's existing components, tokens and utilities. Don't introduce a new library or styling approach.
- Keep every state from the contract working, including keyboard and screen-reader behavior.
- Keep the diff focused on the element. No unrelated refactors.
- Afterwards, summarize what changed and anything that moved behind an extra interaction.

## Rules
- **Never add features.** Refining means removing, merging, hiding or restyling, not adding new functionality.
- **Never break the core UX contract** to make something look cleaner. If an option would, say so and drop it.
- **Don't change the meaning of copy.** Shortening is fine; changing what it says is not.
- **Options must be genuinely different.** If two options would look almost the same, replace one.
- **Don't implement before the user picks**, unless they explicitly said to go ahead with your recommendation.
- Keep contrast and touch-target sizes accessible. Lighter and quieter must still be readable.
