# Lessons

## App shells must own the viewport, not grow with their nav
*2026-11-10 — admin sidebar*

`AdminShell` used `min-h-screen flex` with the sidebar as a normal flex child.
Every nav link added height to the **document**, so once the list reached 11
items the page scrolled and the "Back to site" footer sat below the fold.

A shell with a persistent sidebar should be exactly one viewport tall and let
only the content column scroll:

- root: `h-dvh flex overflow-hidden` (`h-dvh`, not `h-screen` — `100vh`
  overshoots on mobile where the URL bar is counted)
- nav: `flex-1 min-h-0 overflow-y-auto` so the nav, not the page, scrolls
- content: `flex-1 min-h-0 overflow-auto`

`min-h-0` matters on every flex child that scrolls: a flex item defaults to
`min-height: auto`, which refuses to shrink below its content and quietly
defeats `overflow-auto`.

Check before shipping: does anything rely on the *document* scrolling
(`window.scrollTo`, `scrollIntoView`, `sticky` positioned against the page)?
Those break when the scroll container moves inward.

`DashboardSidebar` already solved this with `fixed h-screen overflow-y-auto`;
the admin shell had simply never been given the same treatment.

## Reproduce the reported interaction before calling a UI bug fixed
*2026-11-11 — searchable select would not scroll*

The category dropdown "closed on scroll". I fixed the close-on-scroll listener,
could not reach the dialog in my test browser, and reported it fixed anyway.
The real cause was the one already written above: the option list was a flex
child without `min-h-0`, so it never became scrollable and the wheel scrolled
the page behind it (which closed the panel).

- If the exact reported state cannot be reproduced, say "not verified" and keep
  digging rather than shipping the first plausible cause.
- For any "won't scroll" report, check `scrollHeight > clientHeight` on the
  element first. If they are equal, it is a layout bug, not an event bug.

## A test harness that can vanish must gate the action itself
*2026-12-10 — admin loading-state test on the production DB*

To test spinners without writing data I patched `window.fetch` in the tab to
delay and fake-fail admin writes. A sidebar click then did a full page load,
which silently dropped the patch, and the next "Hide" click was real: a live
promotion was hidden for ~20 seconds before I noticed and restored it. The
batch even checked `__patched` first - but a failed check does not stop the
clicks queued after it.

- When a safety net lives in page memory, re-install it after EVERY
  navigation and trigger the risky action from the same script that verifies
  it (`if (!window.__patched) throw ...; button.click()`), never as a separate
  step that runs regardless.
- Prefer a target that cannot hurt: a local or staging DB over production.
- The same session's second slip had the same root: the fetch patch read
  `input.url`, but Next's own RSC requests pass a `URL` object, so the patch
  threw, Next fell back to a full page load, the patch vanished, and a
  "test" reorder of a real category went through (restored ~30 s later).
  A harness must handle every input shape (string, URL, Request) and fail
  closed. And never mix real writes into a fake-write test run.
