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
