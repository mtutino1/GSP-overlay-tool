# Fast Start banners - build workflow, template rules and current state

Handoff doc for picking this work up in a new conversation. The overlay tool itself is documented in `../README.md`; this file covers everything *around* it: the Innovid template rules we've learned, the PSD-to-code pipeline, the sheen / speed conventions, and where the deliverables stand.

## Who and how

- The owner is a banner builder who works **only in Innovid variables** (the `frameNContents` cells) and never touches the HTML. Output must be minimal: `absolute` attribute, `left` / `top` (or margins), `font-size`, `text-align`, `line-height`. No junk markup.
- Seven sizes: 300x250, 320x50, 300x50, 728x90, 970x250, 160x600, 300x600. 320x50 and 300x50 are "mobile".
- Two campaigns: **OFFER** and **NO OFFER**. The designer works in Photoshop with layer comps; PSDs live in `Input/<mmddyy>/` (the NO_OFFER PSDs are tagged `NO_OFFER`).
- Dated folders under `Input/` hold each drop: `120726` (PSDs, template zips, first exports, `versions (2).xlsx`), `120826` (creative notes RTF + the 14-ad exports).
- Latest deliverable: `Output/Fast_Start_14ads_sheen_pass3.xlsx`, built on `Input/120826/versions-export_14-ads_20261209011821.xlsx`. Older files in `Output/` are superseded.

## Rules of engagement (learned the hard way)

1. **Always start from the user's newest Innovid export, change only the cells asked for, write a NEW file, and diff-verify** against the export. Once, a build from scratch overwrote edits the user had made in Innovid. If no export newer than the last deliverable exists, say so and warn that ingesting would overwrite later Innovid edits.
2. Creative notes marked "I'll hit this by hand" are the user's - skip them, and leave their edits alone.
3. Flag ambiguities before building ("Flag anything ahead of time"). Present a plan first when asked.
4. The user commits / tags / pushes through the overlay-tool repo flow (`git tag vX && git push origin vX` is run by the user or after explicit approval). jsDelivr tags are immutable: a fix is a new patch tag. Current tool release: **v3.8.0**.
5. Don't claim things are verified in Innovid: everything here was checked in a local copy of the template, never in a real Innovid import / preview.

## Frame layouts

| | OFFER | NO OFFER |
|---|---|---|
| f1 | headline (`<rtb>`), "tailored to your small business" in `<b light-blue sheen>` | "Different businesses have `<b light-blue sheen>different needs`" |
| f2 | "The most reliable..." **plus-sign frame** (`<rtb>`) | TSA logo + "Get flexible solutions for your business" |
| f3 | price frame ("Get started for just $50/mo", for 12 months) | **plus-sign frame** |
| f4 | PPC frame (`PPC_1k.png`, LIMITED TIME OFFER, SWITCH TODAY) | TSA logo + "Solutions tailored to one business. `<b light-blue sheen>Yours.`" + CTA |

- **Mobile offer** (320x50, 300x50): f1 headline, f2 price, f3 `$1,000` PPC text. No plus frame. **Mobile no-offer**: f1 and f2 only (f2 = TSA logo + copy).
- **728x90 no-offer** comes from two PSDs: `m1` = frames 1-3, `m2` = frame 4 (`4_Alt` comp).
- **300x50 has no PSD**: derived from the 320x50 comp with a squeezed x offset (`0.955`).
- 970x250 offer once had a fifth "alt" frame (comp `4_ALT`, art director's preference); the user removed it.
- Frame 4 images: `PPC_1k.png`; TSA frames use `TSA_Logo.png` in `frame2Image` / `frame4Image` (mobile: `frame2Image`). Real image aspect ratios differ from the placeholders used in testing.
- The Comcast Business logo is positioned by the template and cannot be matched to the comps.

## Template rules (banner.js / CSS)

- **`absolute` attribute** on a `<line>` (`#banner [absolute]{position:absolute;width:initial}`) makes the line shrink-wrap and be positioned by `left` / `top`. `style="position:absolute"` does NOT shrink-wrap (lines render full width).
- Offsets: `left` / `top` are relative to the frame container, not the banner edge (the container has an inset, ~13px on 160x600, ~26px on 728x90). Always calibrate by measuring.
- **`exit-time="N"`** on the wrapper sets the frame hold (default 3s). Only the hyphenated spelling is read: `exitTime="3.5"` and `exit-time:"2.5"` (colon) are silently ignored. Plus frames and price frames are `exit-time="3.5"`.
- `banner.js` removes frames whose contents are empty.
- **`sheen`** on a `<line>`, `<big-price>`, `<img>` (inside a line) or `<b>` turns the sheen on for that line. Sheen runs after the frame's rest time.
- **`sheen-speed="N"`** on the wrapper (`<rtb>` / `<offer>`): sweep time = distance / 300px-per-sec / N. **Higher = faster.** Default 1; 1.2 is 20% faster. Frame-wide: it affects every sheen in that frame.
- **Sheen mask is clipped to the line's own box** (`.line-contents`). Anything outside that box gets no sheen:
  - the price's "/mo" (`per-month`) is positioned outside the digits' box -> fix: `margin-right:0.5em` on every `<big-price ... per-month>`. This pushes the box out over "/mo" without moving anything. Applied everywhere.
  - the price's "$" sits outside on the left and has the same clipping. **Not fixed** (not requested); would need `margin-left` plus a compensating `left`.
  - an absolutely positioned child in a line with no size of its own (the old hand-built 300x250 / 300x600 offer price) gives a zero-height box -> no sheen at all. Those prices were rebuilt as `<line absolute style="left;top"><big-price dollar per-month sheen bold style="font-size:Npx;margin-right:0.5em;">50</big-price></line>` (300x250: left 75, top 63, 85px; 300x600: left 62, top 225, 91px).
- Standard price markup: `<big-price dollar per-month sheen bold style="font-size:..px;margin-right:0.5em;">50</big-price>`; the template expands `dollar` / `per-month` into the $ and /mo elements.
- **PPC hover:** `scale-on-hover` attribute on the `<line>` holding the PPC `<img>` (from the 300x250 asset in `versions (2).xlsx`). Default scale 1.1; `scale-on-hover="1.05"` for subtler. It triggers on hover of the **whole banner**, not just the image (template CSS). Applied to offer f4 on the five desktop sizes.
- Per-frame animations go in a `<script>` as the first child of the wrapper, e.g. `tl.to('#main-logo', { duration: 0.5, y: 17, ease: 'power1.inOut' }, 0.1)` (728x90 offer f3 / f4 and no-offer f4 move the logo down for the CTA).
- `<b light-blue sheen>` for coloured runs. Mixed colour runs are NOT in the PSD layer dump: detect them from comp pixels (cyan ~3ED8F3).
- Keep everything inside the frame wrapper; position with inline styles, not `customStyles`.

## Sheen and speed conventions (as shipped in pass3)

| Where | `sheen-speed` | Why |
|---|---|---|
| 970x250 + 728x90 frame 1, offer and no-offer | **1.44** | creative: "too slow", +20% twice (1.2 x 1.2). Offer 728x90's "Down by 20%" was read as sweep time -20% = faster. |
| 728x90 + 970x250 no-offer, other frames | 1.2 | "speed up the sheens +20%" |
| Plus-sign frames (all sizes) | 0.14-0.43 (computed) | a ~18px glyph sweeps in 0.1s at default; slowed to a ~0.5s glint |
| 728x90 offer price frame (f3) | 0.5 | small price box sweeps too fast to see |
| Mobile offer price (f2) and `$1,000` (f3) | 0.4 | matches the `versions (2)` reference (`<offer sheen-speed=".4">`) |

Plus-sign frames (both sets): every "+" line has `sheen`; narrow absolute plus lines were widened to a centred box `width = min(6.5 x font-size, banner width)` with `text-align:center` and `left` shifted so the glyph does not move; speed = `(0.18 x W + 0.6 x font-size) / 150`. This gives the same soft ~2.8s wash as the 300x600 offer plus frame (the one the user liked). Legacy offer 300x250 / 300x600 plus lines were already wide boxes (0.42 / 0.43).

No-offer TSA logos: `<img sheen ...>` on every logo frame (f2 and f4; mobile f2).

## Verified legal copy (all matched on 12/08)

- Desktop offer (300x250, 160x600, 300x600, 728x90, 970x250): f2 = Signal65 line ("Most reliable based on Signal65 Report of network reliability and wireless backup solutions of major U.S. providers as of August 2026."); f3 = "Ends 2/21/2027. Restrictions apply. New customers only. 1-year agreement, paperless billing and automatic payments with bank account required. Requires 300 Mbps Internet, SecurityEdge and two of the following additional services: Wireless Connect, SecurityEdge Preferred™ or Comcast Business Mobile. Equipment, taxes and fees extra. After promo, regular rates apply."; f4 = "Offer ends 2/21/27. Not available in all areas. New customers only. Requires qualifying Gig bundle with Voice, SecurityEdge, SecurityEdge Preferred and Wireless Connect. Other restrictions apply."
- Mobile offer: price frame (f2) carries the f3 text, PPC frame (f3) the f4 text, both in a "Learn more" `<popup>`. 728x90 legal is wrapped in a `padding-left` div.
- No-offer: only the "most reliable" frame (f3) carries the Signal65 line; no other legal; mobile no-offer has none.
- Copy oddities taken straight from the PSDs (check with creative): mobile PPC "Switch to Comcast Business get up to a $1,000 prepaid card..." (missing "and"/comma?) and mobile no-offer "Get solutions tailored to one business. Yours." (desktop has no "Get").

## Creative notes status (12/08 round)

All addressed. Claude did: "/mo" sheen, plus sheen, 300x600 + 300x250 price sheen, 728x90 price sheen, frame 1 speed-ups, no-offer logo + plus sheen, no-offer 728x90 / 970x250 speed, `$1,000` sheen, plus-frame speed standard, PPC hover. The user did by hand: end-frame copy spacing (970x250 + 728x90 offer), 160x600 no-offer f1 height, 970x250 no-offer one-line headline + lower CTA. Mobile spacing note was already resolved.

## The PSD-to-code pipeline (`tools/comp-match/`)

Windows, Photoshop (COM), Python (use `py -I`; PIL available, no numpy), Chrome via the Claude-in-Chrome tools.

1. **Export comps + dump layers** with Photoshop: `BannerData/resize/run_jsx.ps1` (outside this repo, `D:\Projects\Build\GSP_Builds\BannerData\resize`) runs `export_comps.jsx` (one PNG per layer comp -> `Output/comps*/<size>/`) and `dump_master.jsx` (layer names, bounds, text size / justification / leading / colour / font per comp -> `Output/dumps*/<size>.json`). Dumps are 2x: divide rects by canvas width / banner width. Text layer sizes can be wrong (designer scales layers) - fit by width.
2. **Generate frame code**: `gen.py` (offer) / `gen2.py` (no-offer) read the dumps and write `frames/<size>.json` plus `.target.json` in the harness; `PLAN` at the top maps size -> frames -> dump + comp (this is where 728x90 m1 / m2 and the 300x50-from-320x50 derivation live).
3. **Refine in the browser**: `refine.js` (`refine(size)`) nudges each element's left/top/font-size so its rendered rect matches the PSD rect; paste the returned JSON into `frames/<size>.result.json` and re-run the generator. `cmp(size, n)` overlays the comp with difference blending. Run at page zoom 1.
4. **Build the workbook**: `mkxlsx.py` / `mkxlsx2.py` (earlier from-scratch builds - do not use once the user is editing in Innovid) or **`xform.py`** (the current cell-level pass: `py -I xform.py <export.xlsx> <out.xlsx>`; idempotent on its own output; sets sheen / speeds / price rebuild / hover / typo fixes). Edit its tables (`PLUS_SPEED`, `PRICE_SPEED`, `REBUILD`, `SPEED`) rather than hand-editing cells.
5. **Test in the harness**: `loadx.py <xlsx> OFFER|NO_OFFER` writes each row's frames to `frames/<size>.json`; open the size's `live.html`; `sh.js` provides `sh(n)` / `shAll()` (sheen layers + sweep times), `glyph(n)` (plus glyph centres), `plusSp(n)`.

### Harness (scratch, in `%TEMP%\harness` - rebuild if gone)

- One folder per size = the unzipped template (`Input/120726/CB-DCO-Q4-26-Mega-v6-<size>.zip`) plus `gsap.min.js` locally; `mklive.py` creates `live.html` (stubs `myFT`, fetches `/frames/<size>.json` with `cache:'no-store'`, generates placeholder images).
- Serve with `cd %TEMP%\harness && py -m http.server 8765 --bind 127.0.0.1`.
- Chrome blocks URLs containing `NNNxNNN`: 728x90 is served from `w728/`, 160x600 from `w160/` (copy `frames/160x600*.json` to `w160*.json`).
- Chrome caches `live.html`: open pages with a throwaway query (`live.html?v3`).
- The tool-output filter blocks `=` in JS results: wrap output in `.replace(/=/g,' EQ ')`.
- The Claude-in-Chrome automation tab id changes each session; call `tabs_context_mcp` first.

## Overlay tool roadmap (not built)

- **Frame picker + xlsx write-back** ("Phase 3"): drop the versions xlsx on the panel, pick size / frame, edit, "Save to sheet", "Download xlsx". Plan: edit the sheet XML in place so only edited cells change (no library rebuild), load a small zip lib from the same CDN, warn when the preview page size does not match the row, validate the saved frame renders, ship as v3.9.0.
- **Grid / guide overlays for centering and aligning** (idea from production, 12/08). Two modes, both drawn over the banner and click-through like the comp image:
  - **Decided (12/08, user):** "thirds" means thirds of the **whole banner** (no safe-area inset), and guides/grids are **tool-only - never written into the frame code**.
  - **Thirds grid** - one toggle: two vertical + two horizontal lines at 1/3 and 2/3 of the whole banner. Also worth including: a banner-centre crosshair toggle (centring is the more common need than thirds).
  - **Individual guides** - Photoshop-style: **+ H / + V** buttons drop a guide at the banner centre; drag to move it (thin hit-strip only, so Pick / drag on the banner is unaffected); a number box sets it exactly; double-click or **x** removes it; **Clear guides**. Guides are tool-only and never written into the frame code.
  - Optional follow-ons: a readout of the selected element's centre vs the banner centre ("3px right of centre"), and snap-to-guide while dragging in Position mode.
  - Implementation notes: reuse the fixed-position overlay + `fitComp()` pattern (`overlay-tool.js` ~line 304, track the banner rect on resize/scroll), z-index just under the panel, one new Grid row in the panel. Thirds/centre is ~40 lines; draggable guides ~150-250 lines. Main risks: pointer-event layering with the existing drag handler (~line 1463) and the pop-out panel, banner CSS scaling, and showing guide positions in banner px while the X/Y boxes use frame-container offsets (the container is inset, e.g. ~26px on 728x90) - label the coordinate space clearly. Ship as v3.9.0 or v3.8.1 (thirds/centre first).
- **Panel on top / standalone preview tab** (the original pain point of tab juggling).
- Untested on a real banner: bookmarklet pop-out, `right:auto` output, the centred-margin tweak.

## Other caveats and offers

- `Output/*.xlsx` carry an openpyxl fingerprint in `docProps/app.xml` (`Microsoft Excel Compatible / Openpyxl 3.1.5`); the user asked once about traces and was offered a metadata strip (not done).
- `Input/`, `Output/`, `Notes/`, `tools/` and this `docs/` folder are untracked in git; commit `tools/` and `docs/` if they should be kept with the tool, leave `Input/` and `Output/` out.

## Other campaign: CBM Ask 3 (Comcast Business Mobile, 12/09)

- Input: `Input/120926/versions-export_7-ads_20261209201404.xlsx` (14 rows = 7 sizes x V1 "Previous Eligibility" / V2 "Expanded Eligibility") + `CBM_Ask3_Version1_Version2.rtf` (creative notes). Output: `Output/versions-export_7-ads_20261209201404_updated_120926.xlsx` (same name + `_updated_120926`; the user wants that naming).
- Frames: f1 headline ("Switch and save with Comcast Business Mobile"), f2 "Runs on America's best mobile network" (legal: V1 "Comcast Business Internet required.", V2 "Comcast Business Internet, Video or Voice required."), f3 $20 price frame, f4 $2,500 PPC. Mobile (300x50/320x50) has only the price frame (f1) and a text-only "$2,500 Prepaid Card" frame (f2): no headline or "Runs on" frame.
- Applied by `tools/comp-match/cbm_ask3.py` (21 cells): removed "This holiday season" from f1 (callout now "Switch"), `teal-glow` on the PPC img for 160x600 / 728x90 / 970x250, `scale-on-hover` on the PPC line (on the `<img>` itself for 970x250, whose line is empty), PPC shrink (160x600 height 90 -> 72; 728x90 60 -> 51, nudged left +7 / top +3.5 to keep the centre; assumes a 185:120 card aspect), and a missing `</div>` on V2 728x90 f2 legal. Mobile rollover skipped by the user's call. All disclaimers were verified against the notes.

**Status 12/09: guides + thirds BUILT in `overlay-tool.js` as v3.9.0 (local only, not committed or tagged).** Panel section "Guides": + Vertical / + Horizontal (drop at banner centre, drag the square handle or type X / Y in banner px), Clear, Thirds checkbox. Overlay only, never in "Copy for Innovid". Tested in the local harness at 728x90 (add, drag, thirds). Not built: banner-centre crosshair, snapping. README bookmarklets still point at v3.8.0 until a v3.9.0 tag exists.

**12/09 later:** v3.9.0 also has a **Screengrab (JPG, 1x)** button (top of the panel): uses the browser's tab-capture prompt (pick "This tab"), hides comp/guides/docked panel, crops to the banner, saves `banner_<W>x<H>_t<time>s.jpg` at 1x. Crop pipeline tested with a stubbed capture stream; the real browser prompt was NOT exercised. Also: `tools/comp-match/eyebrow_offer.py` changes "LIMITED TIME HOLIDAY OFFER" to "LIMITED TIME OFFER" (one line) in `Output/versions-export_7-ads_20261209231114_updated_120926.xlsx` (20 cells; the new export has 3 versions per size: default + Ask 3 V1 + V2).

**12/10:** v3.9.1 screengrab fix: the first version used `preferCurrentTab`, which from the pop-out only offered the pop-out itself. Now the browser's chooser lists tabs (windows/screens hidden); the user picks the banner's TAB; a non-tab choice is rejected with a message. Not tested against the real chooser.
Fast Start campaign changes (`tools/comp-match/flex_stagger.py`, output `Output/versions-export_14-ads_20261210001314_updated_121026.xlsx`, 15 cells): (1) `Get <b light-blue sheen>flexible</b>` on the 5 NO_OFFER "Get flexible solutions for your business" frames (same treatment as the existing "tailored to..." sheen); (2) the 10 plus frames get a small `<script>` that staggers phrases (`var gap = 0.5;` seconds between phrases is the speed knob; each "+" lands halfway between its two phrases) and `exit-time` 3.5 -> 4. Template facts: every `<line>` already enters at index*0.05s, so there is no stagger without the script; author `<script>`s get `tl` and `id`, and run twice (the sheen layer holds a clone), hence the `data-staggered` guard. Sheen timing of the plus signs was not retuned. The 300x250 OFFER plus frame was exported without its `</rtb>`; left as is.

**12/10 CBM Ask 3 creative feedback** (`tools/comp-match/cbm_notes.py`; input `Input/120926_FastStart/versions-export_7-ads_20261210015610.xlsx`, output `Output/versions-export_7-ads_20261210015610_updated_121026.xlsx`, 30 cells, Ask 3 V1+V2 only, never "default"). Mobile f1 "per Standard line" on two lines + "Learn more" under it; mobile f2 "Prepaid Card" font sized to the qualifying line's width (320x50 7.7px, 300x50 8.5px); 728x90 eyebrows (CBM/BPFM) set to the LTO pill's 9px + same padding (no fixed width: shrink-wraps, 10px each side; headline moves left, so f2+f3 legal padding re-aligned to 127/126), LTO eyebrow + "when you get 10 lines" vertically centred, f1 headline centred (margin-top:10px), f3 legal aligned to the headline; 970x250 f1 "with" on line 2 (line margin removed), f4 qualifier centred on card. Template facts: `<rtb>` is vertically centred, so `top`/`margin-top` move text only half a px per px; Chrome blocks the `728x90` folder URL in the local harness (use `w728`) and two http.servers on port 8765 hang pages. Rollover ("scale-on-hover") does nothing on this older template: creative will see it in the new template files. Open flag: 300x50 "Prepaid Card" now ends ~4px into the logo box.

**12/09 evening, CBM mobile legal** (`tools/comp-match/legal_up.py`; `Output/versions-export_2-ads_20261210035410_updated_120926.xlsx`, 4 cells): the legal variable's box (absolute, ~5.5px tall at the banner bottom) does not clip, only the banner edge does, so `position:relative;top:-Npx` on the legal div moves "Learn more" and keeps it clickable. Frame 2 only: 300x50 -9px, 320x50 -10px (link ~1.6-1.9px under "when you get 10 lines"). Screengrab rethink pending: Innovid preview is `api.flashtalking.net/lcrp/tia/<id>?configurationName=...`; screengrabs are for client review (PNG acceptable). Options: DOM-render without the picker (test fidelity), Chrome "Capture node screenshot".

## Screengrab / BannerGrab - parked, user will come back to it (12/09)

**Goal:** save the banner as it looks right now at 1x for client review (PNG is fine; JPG was the original ask). The overlay tool's v3.9.0/3.9.1 "Screengrab" button is unreliable - do not build more on it.

**What went wrong (diagnosis, not all confirmed):**
- v3.9.0 used `getDisplayMedia({preferCurrentTab:true})`. From the pop-out panel Chrome offered only the pop-out's own tab ("OverlayToolV3"), never the banner's tab.
- v3.9.1 dropped `preferCurrentTab` so Chrome shows its tab chooser (tabs only, windows/screens hidden). With many tabs open the chooser list fills up and does not show them all, and there is no browser setting to change that or search it.
- Blank JPG (reported by the user): likely our bug. The code fills the canvas white, then crops the banner's rectangle out of the captured video using `panelWin.innerWidth`; if the rectangle falls outside the captured picture (wrong tab picked, a cross-origin iframe so the banner offset can't be computed, scale mismatch) nothing is drawn and a white image is saved silently. Only tested with a stubbed capture stream, never against the real Chrome prompt (browser dialogs can't be driven from automation).
- The Innovid preview is `https://api.flashtalking.net/lcrp/tia/<id>?configurationName=<version name>`; the overlay tool works there, so the banner is reachable from a bookmarklet.

**Options considered:** (1) a standalone bookmarklet, no panel/pop-out, that injects a small button in the banner's own tab: one click on the button gives user activation in that tab, so `preferCurrentTab` offers "this tab" with no list; crop with Region Capture (`CropTarget.fromElement(banner)` + `track.cropTo`) instead of arithmetic, fall back to the math, and show an error instead of saving white; PNG default, JPG option, output = the banner's CSS size (1x); hide button / comp / guides during the shot. (2) Render the DOM to a canvas with no prompt at all: no tab list, but fidelity risk (sheen masks, drop-shadow glows, 3D phone-wipe, web fonts, cross-origin images taint the canvas); would need a side-by-side test against a real screenshot first. (3) Chrome DevTools: right-click the banner in Elements, "Capture node screenshot": exact PNG today, no tool, but the user finds the console/Elements navigation clunky.

**Decided so far:** the user wants a tool (not the DevTools route), as a separate script ("BannerGrab"), not part of the overlay panel. I proposed option 1 and asked for approval to build it as a new file in this repo (commit locally only, no tag/push), PNG default with JPG option; the user has not answered that yet. Optional extra offered, not requested: "grab all frames" stepping to each frame's rest label and saving one file per frame.

**Caveats to repeat when it is built:** the real Chrome prompt can't be tested by Claude, so the user is the first real test; check Region Capture works when the banner sits in an iframe (it may not; keep the arithmetic fallback); keep the capture a single user click.

## Note: relative positioning on the mobile "Learn more" move
The CBM mobile "Learn more" was moved with `position:relative;top:-Npx` on the legal div. This is plain, well-supported CSS and the template already depends on it everywhere (`line{position:relative}`), but it was only checked in Chrome. If a browser ever misplaces it, the equivalent is `margin-top:-Npx` on the same div (swap it in and re-measure). Not tested in Safari or Firefox.

## BannerGrab built (12/09) - `banner-grab.js` v1.0.0, committed locally only, NOT tagged or pushed

Approved by the user: separate script (not in the overlay panel), **grab all frames**, JPG default (PNG is just a dropdown option). How it works: a box in the banner's own tab; one click opens Chrome's "allow this tab" prompt with the current tab preselected (no tab list); crop via Region Capture (`CropTarget` + `cropTo`) with a calculated crop as fallback; a uniform/blank picture is refused with an error; the timeline is paused at the click and restored afterwards. **Grab all** steps the timeline to each frame's `frameNRest` label + 1.0s (clamped to 0.15s before that frame's exit, label `frameN`) and writes one `.zip` (hand-rolled stored-zip writer). File names include `?configurationName=` from the preview address.
Tested locally with a stubbed capture stream only: zip valid (CRC ok, 4 frames, 970x250), blank stub rejected (found and fixed a bug in the blank check), timeline restored. NOT tested: the real Chrome prompt, real Region Capture, a banner inside a cross-origin iframe. The first real run on the Innovid preview is the real test. Note: GSAP label `frameN` = the frame's exit start; staggered plus frames finish later than `Rest`, hence the 1.0s settle.

## Roadmap: "Record banner" (mp4) - explore (user asked 12/09: "that would be clutch")
Export a screen recording of the banner as mp4. Ideas to evaluate: (1) real-time: reuse the same tab capture (cropped to the banner via Region Capture) with `MediaRecorder`; Chrome records WebM reliably and newer versions can record MP4 (check `MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')`); downside: real-time, stutters if the page is busy, shows the sharing prompt. (2) frame-exact: step the GSAP timeline in fixed increments (e.g. 1/30s), capture each frame, encode with WebCodecs `VideoEncoder` and an mp4 muxer; exact 1x timing and no stutter, but more code and a muxer dependency. Questions to settle: fps, include the sheen, loop length (full timeline incl. intro/logo?), file size limits for client email, whether WebM is acceptable as a fallback.

**BannerGrab v1.1.0 (12/09, user's first real test worked):** added a 1x / 2x / 4x Size dropdown (file names get `@2x` / `@4x`) and trimming of black edge columns/rows (the user's first real capture had thin black strips left and right; cause not confirmed - presumably the crop being a hair larger than the banner; the trim removes near-black edge columns up to 4% of the width / 8% of the height). Caveat: the capture can only be as sharp as the browser shows the banner, so 2x/4x on a normal screen are scaled up (the status line says so); real detail needs browser zoom 200% / 400% with the banner still fitting the window (a 970 wide banner at 200% is 1940 device px). Local tests (stubbed stream with fake black edges): edges removed, sizes 970x250 / 1940x500 / 3880x1000.

**BannerGrab v1.2.0 (12/09):** added a timeline to the box (scrubber, play/pause, back/forward 0.5s, previous/next frame jumping to each frame's settled moment = `frameNRest` + 1s, wrapping at the ends) so a moment can be picked before grabbing without the overlay tool. Uses `banner.mainTL`; hidden if the page has none. Tested in the local harness (scrub, steps, jumps, play/pause); local commit only until the user approves a push/tag.

**12/09, release v3.11.0:** overlay-tool.js 3.11.0 = the old in-panel Screengrab button and its code REMOVED (BannerGrab replaces it); guides + thirds from 3.9 stay. banner-grab.js 1.3.0 = timeline reduced to scrubber + play/pause + previous/next frame jumps (the 0.5s step buttons were removed at the user's request). Both tagged `v3.11.0`; bookmarklet URLs use `@v3.11.0`.
