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

## License

MIT
