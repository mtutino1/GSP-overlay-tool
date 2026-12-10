# GSP Overlay Tool

Browser tool for building and QA'ing HTML banners in Innovid: overlay a design comp on the banner, scrub through its GSAP timeline (`window.banner.mainTL`), and nudge frame elements into place, then copy the frame back out as ready-to-paste Innovid markup.

## Load it

**Console** – paste on the banner preview page:

```
(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/mtutino1/GSP-overlay-tool@v3.9.1/overlay-tool.js';document.body.appendChild(s)})()
```

**Bookmarklet** – create a bookmark with this as the URL:

```
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/mtutino1/GSP-overlay-tool@v3.9.1/overlay-tool.js';document.body.appendChild(s)})()
```

If the preview site blocks outside scripts, paste the contents of `overlay-tool.js` into the console instead.

**Pop-out:** the panel pops out into its own window on load. Browsers only allow that right after a click, so it works from the bookmarklet; if you paste into the console it stays docked - click **⧉**. If pop-out is blocked inside the Innovid preview, the panel shows the banner's address to copy into a new tab.

**Closing the pop-out window closes the tool** and forgets the pasted frame. Use **⇲** to dock the panel back into the page instead.

## Using it

- **Comp:** choose (or drop / paste) an image, then set the opacity and show/hide it. It is stretched to the banner width automatically, so a 1x, 2x or 3x export of the comp all line up, and pinned to the banner's top-left. Click-through.
- **Inspect thru link:** lets Inspect pass through the full-banner `#catch-all` clickthrough link.
- **Timeline:** scrub, step ⏪ / ⏩ 0.5s, and play/pause.
- **Layout Mode / Sheen Debug / Design Rules:** toggle the banner's own debug classes.
- **⧉** pops the panel out (it does this on load when it can), **⇲** docks it back. **−** minimizes the panel and **×** closes the tool.

## Frame editor

1. Paste the frame's Contents variable (e.g. `frame4Contents`) into the box.
2. Scrub to that frame, click **Pick**, then click an element on the banner (Esc cancels). **Parent ↑** selects the element around it.
3. Choose a mode:
   - **Position** (default) - `position:absolute` with `left` / `top`. `<offer>` and `<rtb>` stack their lines, so taking one out used to make the rest slide into the gap. Now the first move **pins every other line in the frame where it sits** (just `position:absolute;left;top`), so only what you move moves. Untick **Pin the rest when I move one** to move a single element. Elements inside a line that has loose text (e.g. an `<img>` in a legal line) aren't pinned - use **Detach image**.
   - **Nudge** - small moves, written as `margin-left` / `margin-top`. Margins push the elements after it along too. On inline elements (e.g. `<span>`) `margin-top` does nothing - the tool tells you.
4. Move it: drag it on the banner, use the ← ↑ ↓ → buttons or arrow keys (Shift = 10px), type in the **X / Y** boxes, or edit the style box directly. Alt/Option + ↑ / ↓ on a number in the style box nudges it (decimals step by 0.01, e.g. `scale:1.14`). **Undo** (or Ctrl+Z) steps back one move; **Undo all** throws everything away.
5. **Size − / +** changes `font-size` (Shift = 0.5px); **Left / Center / Right** sets `text-align`.
   - **Line − / +** (or type a value) sets `line-height` as a plain ratio, e.g. `1.2` (Shift = 0.01, otherwise 0.05). Use it when multi-line copy is spaced differently from the comp.
   - **Image H / W** (with an image or an image-only line selected): type a height or width in px, or use the −/+ buttons (Shift = 5px). It writes `height:Npx` into the style and drops any old `height="N"` attribute.
6. **Text box:** edit the picked element's text. Put `<br>` where a line should break. The banner previews it (approximately - the template may split the text).
7. **Detach image:** an `<img>` that shares a `<line>` with text moves with that text. This puts the image in a `<line>` of its own, in the same spot, so it moves independently.
8. **Copy for Innovid** copies the frame with your changes written in as inline `style=""` attributes. Paste it back into the same Contents variable. With **Tidy on copy** (on by default) it also closes tags that were left open (a missing `</big-price>` or `</rtb>`) and drops repeated style properties.

Nothing else in the markup changes: bare attributes like `sheen bold`, spacing, and `<script>` blocks stay exactly as typed.

**Frames with unclosed tags** (the browser forgives them, but they scramble tag matching): the tool reads an unclosed tag as closed where its parent closes, and tells you how many it found when you paste.

Copy before closing the tool or reloading the preview: moves you haven't copied are lost. As a backup, closing the tool prints the frame with your moves to the console.

### Template rules learned the hard way

- Keep everything inside the frame's wrapper (`<offer>` or `<rtb>`). Elements outside it break the sheen.
- Position with inline styles in the frame, not in `customStyles`.
- Per-frame animations go in a `<script>` as the first thing inside the wrapper, using the frame's `tl`, e.g. `tl.to('#main-logo', { duration: 0.5, y: 24, ease: 'power1.inOut' }, 0.1)`.

## Fast Start banner workflow

The tool is one half of the Fast Start build process. The Innovid template rules (sheen, `exit-time`, hover), the PSD-to-code pipeline in `tools/comp-match/`, the speed conventions and the current state of the deliverables are in [`docs/FAST_START_WORKFLOW.md`](docs/FAST_START_WORKFLOW.md).

## BannerGrab (screenshots)

`banner-grab.js` is a separate tool from the overlay tool: a small box (bottom-left) with a timeline (scrubber, play/pause, 0.5s steps, previous/next frame) and **Grab frame** (the banner as it looks right now) and **Grab all frames** (one image per frame, all in one `.zip`). Output is a JPG (PNG in the dropdown) at 1x, 2x or 4x (bigger sizes are scaled up from what the browser shows, unless you zoom the browser first), named with the preview's version name and the banner size. The browser asks "Allow this tab to be seen?" once per grab: click Allow. Close the Overlay Tool's comp first, or it shows in the picture.

Load it the same way as the overlay tool, with the file name changed (after the release is tagged):

```
javascript:(function(){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/gh/mtutino1/GSP-overlay-tool@vX.Y.Z/banner-grab.js';document.body.appendChild(s)})()
```

## Releasing a new version

1. Update `overlay-tool.js` and push.
2. Tag it, e.g. `git tag v3.9.1 && git push origin v3.9.1` (or create a release on GitHub with a new tag).
3. Change the `@v…` version to the new tag in the loader and bookmarklet above.
