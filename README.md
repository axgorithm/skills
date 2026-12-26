# skills

Agent skills for Claude Code, Codex, Cursor and other coding agents that support [skills](https://skills.sh).

## declutter

You don't like how a piece of UI looks. Instead of letting the agent quietly redesign it its own way, `declutter` gives you options and lets you choose:

1. It writes down what the element must keep doing (its core UX: main task, states, keyboard and screen-reader behavior).
2. It points out what makes it feel busy: competing emphasis, stacked borders and boxes, redundant labels, too much shown at once.
3. It builds 3-4 genuinely different, calmer options (one conservative, one bolder) and shows them side by side as a real visual preview, styled with your project's own colors, fonts and spacing.
4. Nothing is implemented until you pick one (or mix parts of several).

It never adds features: every option removes, merges, hides or restyles.

Use it when a component feels cluttered, noisy or "off", or when you want options for something that already exists.

### Install

```sh
npx skills add axcap1/skills --skill declutter
```

Add `-g` to install it for all your projects instead of the current one.

## alignoor

Something looks slightly off, but you can't say what. `alignoor` measures the real page and checks the code against three rules:

1. **Centered means centered.** Titles, button labels, icons, dialogs and badges sit exactly on the center of the box they belong to, within 1px. That means the visible box (the button, the header bar, the card), not just some wrapper.
2. **Margins come from above.** The page, section or card owns the gutter. Everything inside lines up on it instead of adding its own margin, and full-width bands put their content back on the same edge.
3. **Same margins at every screen size.** No `px-4 md:px-8`: one gutter value from mobile to desktop.

It measures the rendered page at several widths (375, 768, 1280 and 1920px by default) with a small script, flagging things like off-center labels, edges 1-12px off the shared edge, gutters that change between screen sizes and sideways scroll. It also searches the code for the usual causes. You get a report with file, measurement, cause and fix for each finding, and then fixes at the level that owns the spacing (no `-ml-[3px]` nudges). Afterwards it measures again.

Use it when a page looks off-center or misaligned, when edges don't line up, or as a polish pass before shipping.

### Install

```sh
npx skills add axcap1/skills --skill alignoor
```

Measuring needs the app running, plus either a browser tool in your agent or Playwright (`npm i playwright-core`; it uses your installed Chrome if Playwright's own browser is missing). Without either, it does the code checks only and says so.

## landing-copywrite

A wedding venue opens with “The perfect setting for your big day.” You have to dig through the FAQ to find out you can hold two dates while you decide. Here’s how `landing-copywrite` puts that detail to work.

> **Still choosing between two wedding dates?**
>
> We’ll hold both for 48 hours at no charge. Your deposit confirms the date you choose.
>
> **See available dates**

Use it to draft a landing page from a brief, rewrite a section, or compare two versions. It checks what the product can promise, what the visitor still needs to know, and what actually happens when they click.

### Install

```sh
npx skills add axgorithm/skills --skill landing-copywrite
```

## License

MIT
