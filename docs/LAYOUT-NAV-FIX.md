# Bottom navigation and page end

## What was reported

Calculation steps cut off at the bottom of the page on a phone, with the fixed
bottom navigation sitting over the last lines.

## What the live build actually does

The deployed build already cleared the bar: the footer has carried bottom padding
since commit `3033927`. Measured on the deployed site, scrolling to the very bottom
of every route:

| Viewports | Runs | Failures | Smallest gap between the last content line and the bar |
| --- | --- | --- | --- |
| 320, 360, 375, 390, 412, 430, 480 portrait; 568, 667, 844 landscape | 105 | 0 | 111 px |

So the report was not the current build. The same probe run against the build from
before `3033927` reproduces it exactly:

| Build | Runs | Failures | Result |
| --- | --- | --- | --- |
| before `3033927` | 14 | 12 | content ends 24-41 px **below** the top of the bar |

The bar is fixed and 64 px tall, and in that build the footer carried no padding for
it, so the last card and the disclaimer sat underneath it. That is what the
screenshot shows, and a returning visitor whose browser had the old files cached
would still see it after the fix shipped, because the service worker served the
shell cache-first.

## The fix

Three changes, each addressing a cause rather than a number:

1. **The padding follows the bar's real height.** `--bottomnav-h` is the design
   floor (64 px); the shell measures the rendered bar and publishes
   `--bottomnav-measured`, which the footer's padding uses:
   `calc(var(--bottomnav-measured) + var(--safe-bottom) + var(--s4))`. A
   `ResizeObserver` re-measures on wrap, text-size change, resize and orientation
   change, so a taller bar can never under-pad the page.
2. **The bar owns the safe-area inset.** `padding-block: 6px calc(6px +
   env(safe-area-inset-bottom, 0px))` and `min-height` instead of a fixed height,
   so on a phone with a home indicator the buttons sit above the inset instead of
   under it.
3. **A returning visitor gets the current build.** The service worker now serves
   the shell (page, CSS, scripts, data) network-first with a 4 s timeout and falls
   back to the cache, instead of cache-first. Images and fonts stay cache-first.
   `CACHE_VERSION` moved to `mizan-v8`. Offline still works: verified by loading
   online, cutting the network and reloading - the page renders from cache with the
   correct theme and language.

## Measured after the fix

| Scenario | Result |
| --- | --- |
| 320, 390, 430 portrait and 568 landscape, Arabic, dark | 28 runs, 0 failures, smallest gap 112 px |
| Bar forced to 96 px tall (`--bottomnav-h: 96px`) | bar grew 64 -> 96 px, gap stayed 125 px |
| Page grown by a calculation after load | gap 125 px, unchanged |
| In-page self test, 390 px Arabic dark | 488 checks, 0 failures |
| In-page self test, 320 px English light | 488 checks, 0 failures |
| In-page self test, 1440 px English light | 390 checks, 0 failures |
| Offline reload after the service worker installs | page renders, correct title and theme |

## How to re-run it

```
node tests/nav-cdp.js https://7medhat7.github.io/mizan-engineering/ ar,en dark,light
node tests/nav-cdp.js file:///workspace/engcalc/index.html ar dark 320,390
```

The probe drives Chrome over the DevTools protocol, emulates each viewport, scrolls
to the very bottom of every route, and reports the gap between the last painted
content line and the top of the bar. It also re-measures after a calculation grows
the page and with the bar forced taller. `NAV_DUMP=/tmp/nav.json` writes the full
per-run table.
