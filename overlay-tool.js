// ============================================
// OverlayToolV3.9.1
// ============================================
// Paste into browser console while previewing a banner.
//
// COMP OVERLAY
// - Comp is pinned to the banner's top-left corner (0,0)
// - Comp is click-through -> Inspect picks the BANNER, not the comp
//
// TIMELINE (needs a GSAP timeline at window.banner.mainTL)
// - Drag the scrubber to seek; ⏪ / ⏩ step 0.5s; ▶ / ❚❚ play-pause
// - "Layout helpers" adds a "layout-mode" class to <html> (banner's CSS reacts to it)
// - "Inspect thru link" (separate, on by default) lets Inspect pass through the
//   full-banner #catch-all clickthrough link, so you can see the real elements
// - Closing the tool resumes playback
//
// SCREENGRAB (3.9) - "Screengrab (JPG)" saves the banner as it looks right now, at 1x
// (the banner's own pixel size). The browser asks once per click what to share:
// pick the banner's TAB (not a window or screen) and Share. The tool's own overlays (comp, guides, docked panel) are hidden for the shot
//
// GUIDES (3.9) - alignment aids, drawn over the banner, never written into the frame code
// - "+ Vertical" / "+ Horizontal" add a guide; drag its square handle, or type its X / Y
//   (banner pixels). Guides stay put while you switch frames, so you can line things up
//   frame to frame. "Thirds" draws the banner split into thirds both ways
//
// FRAME EDITOR (3.3; Position / Nudge, pinning, text controls in 3.6) - the main way to position things
// - Paste the frame's Contents variable (e.g. frame4Contents) into the box
// - "Pick", then click an element on the banner (Esc cancels)
// - Position (default) = position:absolute + left / top. The first move pins EVERY
//   other line in the frame where it sits (left / top only), so nothing slides into the
//   gap. Untick "Pin the rest" to move just the one element
// - Nudge = small moves, written as margin-left / margin-top (things after it shift)
// - Size − / + and Left / Center / Right write font-size and text-align
// - Text box: edit the picked element's text, put <br> where a line should break
// - "Detach image" puts an <img> that shares a line with text into a line of its own
// - Move it by dragging it on the banner, with the ← ↑ ↓ → buttons or arrow keys
//   (Shift = 10px), with the X / Y boxes, or by typing in its style box. Ctrl+Z undoes
// - "Copy for Innovid" copies the frame with your changes written in as inline
//   style="" attributes - the same format as hand-written frames. Paste it back into
//   the same Contents variable. "Tidy on copy" (on by default) also closes tags that
//   were left open and drops repeated style properties. Nothing else is changed
// - Copy before closing or reloading: uncopied moves are lost
//   (closing the tool prints the frame to the console as a backup)
//
// POP-OUT / SMALL BANNERS
// - The panel pops out into its own window on load (3.5). If the browser blocks
//   that, it stays docked - click "⧉"
// - Closing the pop-out window closes the tool and forgets the pasted frame
//   ("⇲" docks it back into the page instead)
// - The comp goes into the banner, but a docked PANEL goes into the top-level page
//   when it can, so a 300x50 iframe doesn't clip it. Drag it by its title bar
// - If the panel has to live inside a tiny banner, it starts minimized - use "⧉"
//
// GENERAL
// - Finds the banner in this window or any same-origin iframe
//   (cross-origin iframe: pick its context in the DevTools console dropdown first)
// - "−" minimizes the panel, "×" removes the tool entirely
// - Safe to re-paste: any previous copy (incl. V1 / INK LayoutHelper) is removed first
// ============================================

;(function () {
    // ---------- Find the banner ----------
    // Search this window, then same-origin iframes, for banner.mainTL
    function findBannerWin(w) {
        try {
            if (w.banner && w.banner.mainTL) return w
        } catch (e) {
            return null // cross-origin frame
        }
        for (var i = 0; i < w.frames.length; i++) {
            var found = findBannerWin(w.frames[i])
            if (found) return found
        }
        return null
    }

    // Walk up to the highest same-origin parent, so the panel isn't clipped by the banner iframe
    function topAccessibleWin(w) {
        while (w !== w.top) {
            try {
                w.parent.document // throws if cross-origin
                w = w.parent
            } catch (e) {
                break
            }
        }
        return w
    }

    var win = findBannerWin(window) || window // where the banner + comp live
    var doc = win.document
    var panelWin = topAccessibleWin(win) // where the panel lives
    var panelDoc = panelWin.document
    var inBanner = panelDoc === doc

    // Remove previous copies (V2, V1, and the INK LayoutHelper) to prevent stacked tools
    ;[window, win, panelWin].forEach(function (w) {
        if (w.__overlayToolV3) w.__overlayToolV3.destroy()
        if (w.__compOverlay) w.__compOverlay.destroy()
    })
    var oldInk = doc.getElementById('INK-LayoutHelper')
    if (oldInk) oldInk.remove()

    var tl = (win.banner && win.banner.mainTL) || null

    var Z = 2147483647 // highest possible z-index
    var STEP = 0.5 // seconds per ⏪ / ⏩ click
    var POP_SIZE = { width: 330, height: 720 }

    // Inspection helpers from INK LayoutHelper
    // Click-through: the full-banner #catch-all link sits on top of everything and steals Inspect
    var CATCHALL_CSS = '#catch-all { pointer-events: none !important; }'
    var LAYOUT_MODE_CLASS = 'layout-mode' // banner's own CSS reacts to this class on <html>
    var SWAP_DEBUG_CLASS = 'swap-debug'
    var SHEEN_DEBUG_CLASS = 'sheen-debug'
    var SHOW_DEBUG_CLASS = 'show-debug'

    // ---------- Comp image ----------
    var img = doc.createElement('img')
    img.style.cssText =
        'position:fixed;top:0;left:0;opacity:0.25;pointer-events:none;display:none;' +
        'max-width:none;max-height:none;margin:0;padding:0;border:0;z-index:' +
        (Z - 1) +
        ';'
    doc.body.appendChild(img)

    // ---------- Helper stylesheet ----------
    var helperStyle = doc.createElement('style')
    ;(doc.head || doc.documentElement).appendChild(helperStyle)

    // ---------- Control panel ----------
    var btn =
        'background:none;border:0;color:#fff;cursor:pointer;font:bold 14px/1 sans-serif;padding:0 3px;'
    var row = 'display:block;margin:5px 0;cursor:pointer;'
    var tlBtn =
        'flex:1;padding:3px 0;cursor:pointer;font:12px/1 sans-serif;' +
        'background:#ddd;color:#111;border:1px solid #888;border-radius:3px;' // explicit, so banner CSS can't wash them out
    var PLAY = '▶︎' // ︎ = draw as plain text, not an emoji, so it takes the button's dark color
    var PAUSE = '❚❚'
    var look =
        'background:rgba(0,0,0,0.85);color:#fff;font:11px/1.3 monospace;' +
        'padding:4px 6px;box-sizing:border-box;text-align:left;'
    var frArea =
        'display:block;width:100%;box-sizing:border-box;margin:4px 0;' +
        (inBanner ? 'height:60px;' : 'height:110px;') +
        'background:#111;color:#fff;border:1px solid #555;border-radius:3px;' +
        'font:10px/1.4 monospace;padding:4px;resize:vertical;'
    var frStyleArea =
        'display:block;width:100%;height:44px;box-sizing:border-box;margin:4px 0;' +
        'background:#111;color:#9fe8c8;border:1px solid #555;border-radius:3px;' +
        'font:11px/1.4 monospace;padding:4px;resize:vertical;'
    var hint = 'color:#aaa;margin:6px 0 2px;'
    var numIn =
        'flex:1;min-width:0;box-sizing:border-box;padding:2px 4px;' +
        'background:#111;color:#9fe8c8;border:1px solid #555;border-radius:3px;font:11px/1.3 monospace;'

    // Docked: top-right inside the banner, or bottom-right of the outer page (usually clear of the banner)
    var DOCK_CSS =
        'position:fixed;border-radius:6px;z-index:' +
        Z +
        ';' +
        look +
        'overflow-y:auto;' +
        (inBanner
            ? 'top:4px;right:4px;max-height:calc(100vh - 8px);'
            : 'bottom:12px;right:12px;max-height:calc(100vh - 24px);')
    var POP_CSS = look + 'background:#000;min-height:100%;'

    var panel = panelDoc.createElement('div')
    panel.style.cssText = DOCK_CSS

    panel.innerHTML = `
        <div data-el="head" style="display:flex;justify-content:space-between;align-items:center;cursor:move;touch-action:none;">
            <b data-el="title">OverlayToolV3</b>
            <span style="white-space:nowrap;">
                <button data-el="pop" title="Pop out to its own window" style="${btn}">⧉</button>
                <button data-el="min" title="Minimize" style="${btn}">−</button>
                <button data-el="close" title="Close tool" style="${btn}">×</button>
            </span>
        </div>
        <div data-el="body">
            <div data-el="popNote" style="display:none;margin-top:5px;padding:4px;border:1px solid #c90;border-radius:3px;color:#fc6;">
                Pop-out is blocked inside this preview. For a full-size panel, open the banner on its own page - copy this address into a new tab:
                <input data-el="popUrl" readonly style="display:block;width:100%;box-sizing:border-box;margin-top:4px;font:10px monospace;background:#111;color:#fff;border:1px solid #555;">
            </div>
            <input data-el="file" type="file" accept="image/*" style="width:100%;font-size:10px;margin-top:5px;">
            <label style="${row}">Opacity <span data-el="opVal">25</span>%
                <input data-el="op" type="range" min="0" max="100" value="25" style="width:100%;">
            </label>
            <label style="${row}"><input data-el="show" type="checkbox" checked> Show comp</label>
            <label style="${row}" title="Lets Inspect pass through the full-banner #catch-all link"><input data-el="catchall" type="checkbox" checked> Inspect thru link</label>
            <div style="display:flex;gap:4px;margin:5px 0;">
                <button data-el="grab" title="Save the banner as it looks right now as a 1x JPG (the browser will ask to share this tab)" style="${tlBtn}">📷 Screengrab (JPG, 1x)</button>
            </div>
            <div data-el="grabStatus" style="color:#fc6;"></div>

            <div style="border-top:1px solid #555;margin-top:6px;padding-top:4px;">
                <div style="display:flex;justify-content:space-between;">
                    <b>Timeline</b><span data-el="tlTime" style="color:#aaa;">–</span>
                </div>
                <div data-el="tlBox">
                    <input data-el="scrub" type="range" min="0" max="0" step="0.01" value="0" style="width:100%;">
                    <div style="display:flex;gap:4px;">
                        <button data-el="back" title="Back ${STEP}s" style="${tlBtn}">⏪</button>
                        <button data-el="play" title="Play / pause" style="${tlBtn}color:#000;font-weight:bold;">${PLAY}</button>
                        <button data-el="fwd" title="Forward ${STEP}s" style="${tlBtn}">⏩</button>
                    </div>
                    <label style="${row}"><input data-el="helpers" type="checkbox" checked> Layout Mode</label>
                    <label style="${row}"><input data-el="sheenDebug" type="checkbox"> Sheen Debug</label>
                    <label style="${row}"><input data-el="designRules" type="checkbox"> Design Rules</label>
                </div>
            </div>

            <div style="border-top:1px solid #555;margin-top:6px;padding-top:4px;">
                <b data-el="gdToggle" title="Show / hide Guides" style="cursor:pointer;">▾ Guides</b>
                <div data-el="gdBox">
                    <div style="display:flex;gap:4px;margin-top:4px;">
                        <button data-el="gdAddV" title="Add a vertical guide (drag it, or type its X)" style="${tlBtn}">+ Vertical</button>
                        <button data-el="gdAddH" title="Add a horizontal guide (drag it, or type its Y)" style="${tlBtn}">+ Horizontal</button>
                        <button data-el="gdClear" title="Remove all guides" style="${tlBtn}">Clear</button>
                    </div>
                    <label style="${row}"><input data-el="gdThirds" type="checkbox"> Thirds (whole banner)</label>
                    <div data-el="gdList"></div>
                </div>
            </div>

            <div style="border-top:1px solid #555;margin-top:6px;padding-top:4px;">
                <b data-el="frToggle" title="Show / hide the Frame editor" style="cursor:pointer;">▾ Frame editor</b>
                <div data-el="frBox">
                    <div style="${hint}">1. Paste the frame's Contents variable:</div>
                    <textarea data-el="frSrc" spellcheck="false" placeholder="<offer exitTime=&quot;3&quot;> ... </offer>" style="${frArea}"></textarea>
                    <div style="${hint}">2. Pick an element, then move it (or drag it):</div>
                    <div style="display:flex;gap:4px;">
                        <button data-el="frPick" title="Then click an element on the banner (Esc cancels)" style="${tlBtn}">Pick</button>
                        <button data-el="frParent" title="Select the element around this one" style="${tlBtn}">Parent ↑</button>
                    </div>
                    <div data-el="frSel" style="margin:4px 0;color:#9fe8c8;word-break:break-word;">Nothing picked</div>
                    <div style="display:flex;gap:4px;">
                        <button data-el="frModeLayout" title="Position: position:absolute + left / top" style="${tlBtn}">Position</button>
                        <button data-el="frModeTweak" title="Nudge: margin-left / margin-top" style="${tlBtn}">Nudge</button>
                    </div>
                    <div data-el="frModeNote" style="color:#aaa;margin:3px 0 4px;"></div>
                    <label style="${row}" title="The first move pins every other line in the frame where it is, so nothing slides into the gap"><input data-el="frLock" type="checkbox" checked> Pin the rest when I move one</label>
                    <div style="display:flex;gap:4px;">
                        <button data-el="frL" title="Left (Shift: 10px)" style="${tlBtn}">←</button>
                        <button data-el="frU" title="Up (Shift: 10px)" style="${tlBtn}">↑</button>
                        <button data-el="frD" title="Down (Shift: 10px)" style="${tlBtn}">↓</button>
                        <button data-el="frR" title="Right (Shift: 10px)" style="${tlBtn}">→</button>
                    </div>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px;">
                        X <input data-el="frX" type="number" step="1" style="${numIn}">
                        Y <input data-el="frY" type="number" step="1" style="${numIn}">
                    </div>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px;">
                        Size
                        <button data-el="frFontDn" title="Smaller (Shift: 0.5px)" style="${tlBtn}">−</button>
                        <input data-el="frFont" type="number" step="0.5" style="${numIn}">
                        <button data-el="frFontUp" title="Bigger (Shift: 0.5px)" style="${tlBtn}">+</button>
                    </div>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px;" title="Space between lines of a multi-line text (unitless, e.g. 1.2). Writes line-height into the style">
                        Line
                        <button data-el="frLhDn" title="Tighter (Shift: 0.01)" style="${tlBtn}">−</button>
                        <input data-el="frLh" type="number" step="0.05" style="${numIn}">
                        <button data-el="frLhUp" title="Looser (Shift: 0.01)" style="${tlBtn}">+</button>
                    </div>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px;">
                        Align
                        <button data-el="frAlLeft" title="text-align: left" style="${tlBtn}">Left</button>
                        <button data-el="frAlCenter" title="text-align: center" style="${tlBtn}">Center</button>
                        <button data-el="frAlRight" title="text-align: right" style="${tlBtn}">Right</button>
                    </div>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px;" title="Pick an image (or the line that only holds one). Writes height / width into its style">
                        Image H
                        <button data-el="frImgDn" title="Shorter (Shift: 5px)" style="${tlBtn}">−</button>
                        <input data-el="frImgH" type="number" step="1" style="${numIn}">
                        <button data-el="frImgUp" title="Taller (Shift: 5px)" style="${tlBtn}">+</button>
                        W <input data-el="frImgW" type="number" step="1" style="${numIn}">
                    </div>
                    <div style="${hint}">Text - put &lt;br&gt; where a line should break:</div>
                    <textarea data-el="frText" spellcheck="false" placeholder="text of the picked element" style="${frStyleArea}color:#fff;"></textarea>
                    <textarea data-el="frStyle" spellcheck="false" placeholder="style of the picked element" style="${frStyleArea}"></textarea>
                    <div style="display:flex;gap:4px;">
                        <button data-el="frDetach" title="Put the picked image in a line of its own, so it stops moving with the text" style="${tlBtn}">Detach image</button>
                        <button data-el="frStep" title="Undo the last move (Ctrl+Z)" style="${tlBtn}">Undo</button>
                    </div>
                    <div style="${hint}">3. Paste the result back into Innovid:</div>
                    <label style="${row}" title="Closes tags that were left open, and drops repeated style properties"><input data-el="frTidy" type="checkbox" checked> Tidy on copy</label>
                    <div style="display:flex;gap:4px;">
                        <button data-el="frCopy" title="Copy the frame with your changes" style="${tlBtn}font-weight:bold;">Copy for Innovid</button>
                        <button data-el="frUndo" title="Throw away all changes since the last paste" style="${tlBtn}">Undo all</button>
                    </div>
                    <div data-el="frStatus" style="color:#fc6;margin-top:4px;"></div>
                </div>
            </div>
        </div>
    `
    panelDoc.body.appendChild(panel)

    // Panel elements by data-el name, looked up once: they're never replaced, only updated,
    // and the references survive the panel moving into the pop-out window
    var els = {}
    Array.prototype.forEach.call(panel.querySelectorAll('[data-el]'), function (n) {
        els[n.getAttribute('data-el')] = n
    })
    function get(name) {
        return els[name]
    }

    // ---------- Helpers ----------
    function updateHelperCss() {
        helperStyle.textContent = get('catchall').checked ? CATCHALL_CSS : ''
        doc.documentElement.classList.toggle(
            LAYOUT_MODE_CLASS,
            !!(tl && get('helpers').checked)
        )
    }

    function updateDebugClasses() {
        var sheenDebug = get('sheenDebug').checked
        doc.documentElement.classList.toggle(SWAP_DEBUG_CLASS, sheenDebug)
        doc.documentElement.classList.toggle(SHEEN_DEBUG_CLASS, sheenDebug)
        doc.documentElement.classList.toggle(
            SHOW_DEBUG_CLASS,
            get('designRules').checked
        )
    }

    // ---------- Comp controls ----------
    // Fit the comp to the banner: width = banner width, so a 1x, 2x or 3x export all line up
    function fitComp() {
        var b = doc.getElementById('banner') || doc.querySelector('.frame')
        if (!b || !img.naturalWidth) return
        var r = b.getBoundingClientRect()
        if (!r.width) return
        img.style.width = r.width + 'px'
        img.style.height = 'auto'
        img.style.left = r.left + 'px'
        img.style.top = r.top + 'px'
    }
    img.addEventListener('load', fitComp)
    win.addEventListener('resize', fitComp)
    function loadImageFile(file) {
        if (!file || !/^image\//.test(file.type)) return false
        var reader = new FileReader()
        reader.onload = function (ev) {
            img.src = ev.target.result
            img.style.display = 'block'
            get('show').checked = true
        }
        reader.readAsDataURL(file)
        return true
    }

    get('file').addEventListener('change', function (e) {
        loadImageFile(e.target.files[0])
    })

    // The file dialog can refuse to open inside the pop-out window, so also accept
    // a dropped image (on the panel or the banner page) or a pasted one (Ctrl/Cmd+V)
    function hasFiles(e) {
        return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0
    }
    function onDragOver(e) {
        if (!hasFiles(e)) return
        e.preventDefault() // required, or the browser just opens the image
        panel.style.outline = '2px dashed #9fe8c8'
    }
    function onDragLeave() {
        panel.style.outline = ''
    }
    function onDrop(e) {
        if (!hasFiles(e)) return
        e.preventDefault()
        panel.style.outline = ''
        loadImageFile(e.dataTransfer.files[0])
    }
    function onPaste(e) {
        var items = (e.clipboardData && e.clipboardData.items) || []
        for (var i = 0; i < items.length; i++) {
            if (items[i].kind === 'file' && loadImageFile(items[i].getAsFile())) {
                e.preventDefault()
                return
            }
        }
    }
    var dropTargets = [panel, doc]
    dropTargets.forEach(function (t) {
        t.addEventListener('dragover', onDragOver)
        t.addEventListener('dragleave', onDragLeave)
        t.addEventListener('drop', onDrop)
    })
    panel.addEventListener('paste', onPaste)
    doc.addEventListener('paste', onPaste)
    get('file').title = 'Choose an image - or drop / paste one onto this panel'

    get('op').addEventListener('input', function () {
        img.style.opacity = this.value / 100
        get('opVal').textContent = this.value
    })

    get('show').addEventListener('change', function () {
        img.style.display = this.checked && img.src ? 'block' : 'none'
    })

    // ---------- Text box helpers ----------
    // Replace the selected text, keeping Ctrl/Cmd+Z undo working where the browser allows it
    function replaceSelection(ta, text) {
        var ok = false
        try {
            ok = ta.ownerDocument.execCommand('insertText', false, text) // fires "input" itself
        } catch (e) {}
        if (!ok) {
            var s = ta.selectionStart
            ta.value = ta.value.slice(0, s) + text + ta.value.slice(ta.selectionEnd)
            ta.selectionStart = ta.selectionEnd = s + text.length
            var Ev = ta.ownerDocument.defaultView.Event
            ta.dispatchEvent(new Ev('input', { bubbles: true })) // same as typing
        }
    }

    // Find the number under the cursor and add delta to it. Returns false if there isn't one.
    function nudgeNumber(ta, delta) {
        var value = ta.value
        var pos = ta.selectionStart
        var re = /-?\d*\.?\d+/g
        var m
        while ((m = re.exec(value))) {
            var start = m.index
            var end = start + m[0].length
            if (start > pos) break
            if (pos <= end) {
                var decimals = (m[0].split('.')[1] || '').length
                var step = Math.pow(10, -decimals) // 372 -> 373, 1.14 -> 1.15, .3 -> .4
                var next = (parseFloat(m[0]) + delta * step).toFixed(decimals)
                if (parseFloat(next) === 0) next = (0).toFixed(decimals) // no "-0"
                ta.setSelectionRange(start, end)
                replaceSelection(ta, next) // leaves the cursor at the end of the number
                return true
            }
        }
        return false
    }

    // Copy a textarea's contents, flashing the button's label
    function copyFrom(ta, copyBtn) {
        var label = copyBtn.textContent
        function done(ok) {
            copyBtn.textContent = ok ? 'Copied ✓' : 'Copy failed'
            setTimeout(function () {
                copyBtn.textContent = label
            }, 1200)
        }
        function fallback() {
            var ok = false
            ta.select()
            try {
                ok = ta.ownerDocument.execCommand('copy')
            } catch (e) {}
            done(ok)
        }
        var clip = ta.ownerDocument.defaultView.navigator.clipboard
        if (clip && clip.writeText) {
            clip.writeText(ta.value).then(function () {
                done(true)
            }, fallback)
        } else {
            fallback()
        }
    }

    // ---------- Frame editor ----------
    // Picks elements on the banner and writes their positioning back into the pasted
    // frame markup as inline style="" attributes. Everything else in the markup is kept
    // exactly as typed (bare attributes like "sheen bold", spacing, <img />, etc).
    var FRAME_KEY = 'overlayToolFrameSrc' // 3.4 saved the pasted frame here; 3.5 only clears it
    var VOID_TAGS = { img: 1, br: 1, hr: 1, input: 1, meta: 1, link: 1, source: 1, wbr: 1 }
    var frOpen = true
    var frNodes = [] // tags found in the pasted markup, in order
    var frPickSel = '' // selector matching every tag type in the pasted markup
    var frEdits = {} // source tag index -> style text being edited
    var frSelIdx = null // source tag index of the picked element
    var frSelEl = null // the picked element on the banner
    var frSelTwins = [] // ...and the banner's copies of it (the template may draw one for the sheen)
    var frHoverEl = null
    var frPicking = false
    var frRaf = 0
    var frMode = 'layout' // 'layout' = position:absolute + left/top, 'tweak' = margin-left / margin-top
    var frTextEdits = {} // source tag index -> new inner markup (line breaks / text)
    var frTextOrig = {} // source tag index -> [{el, html}] what the banner had, to undo the preview
    var frHistory = [] // snapshots for step-by-step undo
    var FREEZE_UNITS = {
        line: 1, copy: 1, 'image-wrapper': 1, eyebrow: 1, cta: 1, 'big-price': 1, img: 1,
        div: 1, extra: 1, panel: 1, column: 1, row: 1, 'offer-lockup': 1,
    }
    var FREEZE_CONTAINERS = { copy: 1, panel: 1, column: 1, row: 1 } // their children are a group of their own
    var frDirty = false // moves made since the last Copy
    var frDrag = null
    var frBlockClick = false

    var frameStyle = doc.createElement('style') // live preview of the nudges
    frameStyle.setAttribute('data-overlay-tool', 'frame-edits')
    doc.body.appendChild(frameStyle)
    var pickStyle = doc.createElement('style')
    pickStyle.textContent =
        'html.ot-picking, html.ot-picking * { cursor: crosshair !important; }' +
        'html.ot-can-drag, html.ot-can-drag * { cursor: move !important; }'
    ;(doc.head || doc.documentElement).appendChild(pickStyle)

    function makeBox(css) {
        var b = doc.createElement('div')
        b.style.cssText =
            'position:fixed;pointer-events:none;display:none;box-sizing:border-box;z-index:' +
            (Z - 2) +
            ';' +
            css
        doc.body.appendChild(b)
        return b
    }
    var selBox = makeBox('outline:2px solid #0ff;outline-offset:1px;')
    var hovBox = makeBox('outline:2px dashed #f0f;outline-offset:1px;')

    function norm(t) {
        return (t || '').replace(/\s+/g, ' ').trim()
    }

    function frStatus(msg) {
        get('frStatus').textContent = msg || ''
    }

    // Find every opening tag in the markup: its position, its closing tag (closeStart / closeEnd,
    // null for void tags), its parent and its text content. A tag that was never closed
    // (implicit: true) is treated as closed where its parent closes - the way the browser reads
    // it - so one forgotten </big-price> no longer scrambles every tag after it.
    // inserts = the closing tags that "Tidy" would add.
    function parseFrame(src) {
        var re = /<(\/?)([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g
        var nodes = []
        var stack = []
        var last = 0
        var m
        function addText(t) {
            for (var i = 0; i < stack.length; i++) stack[i].text += t
        }
        nodes.inserts = []
        while ((m = re.exec(src))) {
            addText(src.slice(last, m.index).replace(/<!--[\s\S]*?-->/g, ''))
            last = re.lastIndex
            var name = m[2].toLowerCase()
            if (m[1]) {
                // closing tag: pop back to its opener, closing anything left open on the way
                for (var j = stack.length - 1; j >= 0; j--) {
                    if (stack[j].name === name) {
                        for (var k = stack.length - 1; k > j; k--) {
                            stack[k].closeStart = stack[k].closeEnd = m.index
                            stack[k].implicit = true
                            nodes.inserts.push({ pos: m.index, text: '</' + stack[k].name + '>' })
                        }
                        stack[j].closeStart = m.index
                        stack[j].closeEnd = re.lastIndex
                        stack.length = j
                        break
                    }
                }
                continue
            }
            var node = {
                name: name,
                start: m.index,
                end: re.lastIndex,
                tag: m[0],
                text: '',
                closeStart: null,
                closeEnd: null,
                implicit: false,
                parent: stack.length ? stack[stack.length - 1] : null,
            }
            nodes.push(node)
            if (!m[4] && !VOID_TAGS[name]) stack.push(node)
        }
        addText(src.slice(last))
        var tail = src.replace(/\s+$/, '').length
        for (var s = stack.length - 1; s >= 0; s--) {
            stack[s].closeStart = stack[s].closeEnd = tail
            stack[s].implicit = true
            nodes.inserts.push({ pos: tail, text: '</' + stack[s].name + '>' })
        }
        nodes.forEach(function (n) {
            n.text = norm(n.text)
        })
        return nodes
    }

    function setFrame(src) {
        frNodes = parseFrame(src)
        var names = {}
        frNodes.forEach(function (n) {
            if (n.name !== 'br') names[n.name] = 1
        })
        frPickSel = Object.keys(names).join(',')
    }

    var STYLE_ATTR = /\sstyle\s*=\s*("([^"]*)"|'([^']*)')/i

    function styleOf(node) {
        var m = STYLE_ATTR.exec(node.tag)
        return m ? (m[2] != null ? m[2] : m[3]) : ''
    }

    function withStyle(tag, style) {
        style = style.trim().replace(/"/g, "'")
        if (STYLE_ATTR.test(tag)) {
            return tag.replace(STYLE_ATTR, style ? ' style="' + style + '"' : '')
        }
        if (!style) return tag
        return tag.replace(/(\s*\/?>)$/, ' style="' + style + '"$1')
    }

    // "position:relative;top:-4px;" <-> [['position','relative'], ['top','-4px']]
    function parseDecls(s) {
        return s
            .split(';')
            .map(function (d) {
                var i = d.indexOf(':')
                return i < 0 ? null : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()]
            })
            .filter(function (d) {
                return d && d[0] && d[1]
            })
    }

    // Only what we write: repeated properties collapse to the last one (that's the one that
    // wins in the browser anyway), and position / left / top come first, the way you write them
    var LEAD = ['position', 'left', 'top']
    function serializeDecls(decls) {
        var seen = {}
        var out = []
        for (var i = decls.length - 1; i >= 0; i--) {
            if (seen[decls[i][0]]) continue
            seen[decls[i][0]] = 1
            out.unshift(decls[i])
        }
        var lead = []
        LEAD.forEach(function (p) {
            out = out.filter(function (d) {
                if (d[0] !== p) return true
                lead.push(d)
                return false
            })
        })
        return lead
            .concat(out)
            .map(function (d) {
                return d[0] + ':' + d[1] + ';'
            })
            .join('')
    }

    function findDecl(decls, prop) {
        for (var i = decls.length - 1; i >= 0; i--) if (decls[i][0] === prop) return decls[i]
        return null
    }

    // The frame wrapper (<offer>, <rtb>) an element belongs to on the banner
    function frameRoot(el) {
        return (el.closest && el.closest('offer, rtb')) || null
    }

    // Banner elements that are the same thing as el (the template may draw copies, e.g. for the sheen)
    function twinsOf(el) {
        var root = frameRoot(el)
        if (!root || el.tagName.toLowerCase() === 'img') return [el]
        var t = norm(el.textContent)
        var name = el.tagName.toLowerCase()
        var twins = Array.prototype.filter.call(root.querySelectorAll(name), function (d) {
            return d === el || norm(d.textContent) === t
        })
        if (twins.indexOf(el) < 0) twins.push(el)
        return twins
    }

    // Which tag in the pasted markup is this banner element? Matches by tag + text, then by order.
    function mapToSource(el) {
        var name = el.tagName.toLowerCase()
        var cands = frNodes.filter(function (n) {
            return n.name === name
        })
        if (!cands.length) return null
        var root = frameRoot(el)
        if (!root || el === root) return cands[0]
        var domSame = Array.prototype.slice.call(root.querySelectorAll(name))
        var t = norm(el.textContent)
        if (name !== 'img' && t) {
            var byText = cands.filter(function (n) {
                return n.text === t
            })
            if (byText.length === 1) return byText[0]
            if (byText.length > 1) {
                var sameText = domSame.filter(function (d) {
                    return norm(d.textContent) === t
                })
                return byText[Math.min(Math.max(sameText.indexOf(el), 0), byText.length - 1)]
            }
        }
        var i = domSame.indexOf(el)
        return i >= 0 && i < cands.length ? cands[i] : null
    }

    function isShowing(el) {
        var op = 1
        for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
            var cs = win.getComputedStyle(e)
            if (cs.display === 'none' || cs.visibility === 'hidden') return false
            op *= parseFloat(cs.opacity)
            if (op < 0.05) return false
        }
        return true
    }

    // Smallest visible element from the pasted markup under the pointer (ignores pointer-events,
    // so it works even when the template or the clickthrough link swallows clicks)
    function elementAt(x, y) {
        if (!frPickSel) return null
        var best = null
        var bestArea = Infinity
        Array.prototype.forEach.call(doc.querySelectorAll(frPickSel), function (el) {
            var r = el.getBoundingClientRect()
            if (x < r.left || x > r.right || y < r.top || y > r.bottom) return
            var area = r.width * r.height
            if (area >= bestArea || !frameRoot(el) || !isShowing(el)) return
            best = el
            bestArea = area
        })
        return best
    }

    function placeBox(box, el) {
        if (!el || !el.isConnected) {
            box.style.display = 'none'
            return
        }
        var r = el.getBoundingClientRect()
        box.style.display = 'block'
        box.style.left = r.left + 'px'
        box.style.top = r.top + 'px'
        box.style.width = r.width + 'px'
        box.style.height = r.height + 'px'
    }

    function frLoop() {
        placeBox(selBox, frSelEl)
        placeBox(hovBox, frPicking ? frHoverEl : null)
        frRaf = win.requestAnimationFrame(frLoop)
    }

    // Preview: apply each edited style over the element's own inline style
    function applyFrameEdits() {
        var css = ''
        Object.keys(frEdits).forEach(function (idx) {
            var node = frNodes[idx]
            if (!node) return
            var now = parseDecls(frEdits[idx])
            var was = parseDecls(styleOf(node))
            var rules = now.map(function (d) {
                return d[0] + ':' + d[1].replace(/\s*!important\s*$/i, '') + ' !important;'
            })
            was.forEach(function (d) {
                if (!findDecl(now, d[0])) rules.push(d[0] + ':unset !important;') // removed in the box
            })
            css += '[data-ot="' + idx + '"]{' + rules.join('') + '}\n'
        })
        frameStyle.textContent = css
    }

    function clearMarks() {
        Array.prototype.forEach.call(doc.querySelectorAll('[data-ot]'), function (el) {
            el.removeAttribute('data-ot')
        })
    }

    function describe(node) {
        var t = node.text.length > 34 ? node.text.slice(0, 32) + '…' : node.text
        return '<' + node.name + '>' + (t ? ' "' + t + '"' : '')
    }

    function select(el) {
        var node = el && mapToSource(el)
        if (!node) {
            frStatus("That element isn't in the pasted markup. Is the right frame pasted?")
            return
        }
        frSelIdx = frNodes.indexOf(node)
        frSelEl = el
        frSelTwins = twinsOf(el)
        frSelTwins.forEach(function (t) {
            t.setAttribute('data-ot', frSelIdx)
        })
        get('frSel').textContent = describe(node)
        get('frStyle').value = frSelIdx in frEdits ? frEdits[frSelIdx] : styleOf(node)
        get('frText').value = textOf(frSelIdx)
        get('frText').disabled = node.closeStart == null
        frStatus('')
        refreshXY()
        panel.focus() // so the arrow keys nudge right away
    }

    // ----- Pick mode -----
    function stopEvent(e) {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
    }
    function onPickMove(e) {
        frHoverEl = elementAt(e.clientX, e.clientY)
    }
    function onPickClick(e) {
        stopEvent(e)
        var el = elementAt(e.clientX, e.clientY)
        stopPick()
        if (el) select(el)
        else frStatus('Nothing from the pasted frame there - is that frame showing?')
    }
    function onPickKey(e) {
        if (e.key === 'Escape') stopPick()
    }
    var BLOCKED = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'auxclick', 'dblclick']

    function startPick() {
        if (!frNodes.length) {
            frStatus("Paste the frame's Contents variable into the box first.")
            return
        }
        frPicking = true
        doc.documentElement.classList.add('ot-picking')
        doc.addEventListener('mousemove', onPickMove, true)
        doc.addEventListener('click', onPickClick, true)
        doc.addEventListener('keydown', onPickKey, true)
        panelDoc.addEventListener('keydown', onPickKey, true)
        BLOCKED.forEach(function (t) {
            doc.addEventListener(t, stopEvent, true)
        })
        get('frPick').textContent = 'Click the banner…'
        frStatus('Click an element on the banner. Esc cancels.')
    }

    function stopPick() {
        if (!frPicking) return
        frPicking = false
        frHoverEl = null
        doc.documentElement.classList.remove('ot-picking')
        doc.removeEventListener('mousemove', onPickMove, true)
        doc.removeEventListener('click', onPickClick, true)
        doc.removeEventListener('keydown', onPickKey, true)
        panelDoc.removeEventListener('keydown', onPickKey, true)
        BLOCKED.forEach(function (t) {
            doc.removeEventListener(t, stopEvent, true)
        })
        get('frPick').textContent = 'Pick'
        frStatus('')
    }

    // ----- Moving: Tweak (margins) vs Layout (absolute) -----
    var MODES = {
        tweak: {
            props: ['margin-left', 'margin-top'],
            note: 'Nudge: margin-left / margin-top. Things around it may shift.',
        },
        layout: {
            props: ['left', 'top'],
            note: 'Position: position:absolute + left / top. The first move pins the rest of the frame in place.',
        },
    }

    function setDecl(decls, prop, value) {
        var d = findDecl(decls, prop)
        if (d) d[1] = value
        else if (prop === 'position') decls.unshift([prop, value])
        else decls.push([prop, value])
    }

    function pxOf(v) {
        var m = /^(-?\d*\.?\d+)(px)?$/.exec(v)
        return m ? parseFloat(m[1]) : null
    }

    // cs = getComputedStyle(frSelEl), measured once per move and passed down
    function isAbsolute(decls, cs) {
        var pos = findDecl(decls, 'position')
        return /absolute|fixed/.test(pos ? pos[1] : cs.position)
    }

    // Current X / Y for the active mode: from the style box if it's there, otherwise from
    // where the element really is - so the first move starts from the template's own
    // margins instead of jumping to 0
    function readXY(decls, cs) {
        var notYetAbs = frMode === 'layout' && !isAbsolute(decls, cs)
        return MODES[frMode].props.map(function (p, i) {
            var d = findDecl(decls, p)
            if (d) return pxOf(d[1])
            if (notYetAbs) return i ? frSelEl.offsetTop : frSelEl.offsetLeft
            return parseFloat(cs.getPropertyValue(p)) || 0
        })
    }

    // The box an absolute element's left / top are measured from
    function containingBlockOf(el) {
        for (var p = el.parentElement; p && p !== doc.documentElement; p = p.parentElement) {
            var c = win.getComputedStyle(p)
            if (
                c.position !== 'static' ||
                (c.transform && c.transform !== 'none') ||
                (c.filter && c.filter !== 'none') ||
                (c.perspective && c.perspective !== 'none')
            ) {
                return p
            }
        }
        return doc.body
    }

    // The left / top that would keep el exactly where it is now. Its own margins are left out,
    // because they stay in the style and still apply.
    function currentSpot(el, cs) {
        var cb = containingBlockOf(el)
        var x
        var y
        if (cb === el.offsetParent) {
            x = el.offsetLeft // ignores GSAP transforms, which is what we want
            y = el.offsetTop
        } else {
            var r = el.getBoundingClientRect()
            var b = cb.getBoundingClientRect()
            var s = cb.offsetWidth ? b.width / cb.offsetWidth : 1
            x = (r.left - b.left) / s - cb.clientLeft
            y = (r.top - b.top) / s - cb.clientTop
        }
        return [x - (parseFloat(cs.marginLeft) || 0), y - (parseFloat(cs.marginTop) || 0)]
    }

    // Text that can wrap needs its width pinned once it's absolute, or it would re-wrap.
    // Everything on one line (white-space:nowrap, what <line> uses) doesn't need it.
    function pinWidth(decls, el, cs) {
        if (/nowrap|pre/.test(cs.whiteSpace) || findDecl(decls, 'width') || !ownText(el)) return
        var w = el.offsetWidth
        if (cs.boxSizing !== 'border-box') {
            ;['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].forEach(function (p) {
                w -= parseFloat(cs[p]) || 0
            })
        }
        if (w > 0) setDecl(decls, 'width', Math.ceil(w) + 'px')
    }

    function ownText(el) {
        for (var n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3 && /\S/.test(n.nodeValue)) return true
        }
        return false
    }

    // Take the picked element out of the flow without it jumping: left/top = where it sits now.
    function makeAbsolute(decls, cs) {
        var el = frSelEl
        var spot = currentSpot(el, cs)
        setDecl(decls, 'position', 'absolute')
        setDecl(decls, 'left', Math.round(spot[0]) + 'px')
        setDecl(decls, 'top', Math.round(spot[1]) + 'px')
        pinWidth(decls, el, cs)
        if (findDecl(decls, 'right')) setDecl(decls, 'right', 'auto')
        if (findDecl(decls, 'bottom')) setDecl(decls, 'bottom', 'auto')
        return 'Now position:absolute.'
    }

    // ----- Freeze: why things used to jump -----
    // <offer> and <rtb> stack their lines. Take one line out of that stack and every other
    // line slides into the gap. So the first time anything gets positioned, everything else in
    // its group is pinned where it sits (left / top only), and nothing moves unless you move it.
    // Children whose parent holds loose text (e.g. an <img> inside a legal line) are left alone.
    function unitsIn(parent, isRoot, out, seen) {
        out = out || []
        seen = seen || {}
        if (!isRoot && ownText(parent)) return out
        Array.prototype.forEach.call(parent.children, function (c) {
            var node = mapToSource(c)
            if (!node) {
                // something the banner added around the pasted tags: look inside it
                if (c.children.length && !/^(script|style)$/i.test(c.tagName)) unitsIn(c, true, out, seen)
                return
            }
            var idx = frNodes.indexOf(node)
            if (seen[idx] || !FREEZE_UNITS[c.tagName.toLowerCase()]) return
            seen[idx] = 1
            var cs = win.getComputedStyle(c)
            if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') return
            out.push(c)
        })
        return out
    }

    function freezeLevel(parent, isRoot, target, tally, keepFlow) {
        var units = unitsIn(parent, isRoot).filter(function (u) {
            return !(keepFlow && u === target)
        })
        // measure everything first: pinning one line would move the ones after it
        var spots = units.map(function (u) {
            return currentSpot(u, win.getComputedStyle(u))
        })
        units.forEach(function (u, i) {
            var idx = frNodes.indexOf(mapToSource(u))
            twinsOf(u).forEach(function (t) {
                t.setAttribute('data-ot', idx) // the preview finds its elements by this mark
            })
            var decls = parseDecls(idx in frEdits ? frEdits[idx] : styleOf(frNodes[idx]))
            setDecl(decls, 'position', 'absolute')
            setDecl(decls, 'left', Math.round(spots[i][0]) + 'px')
            setDecl(decls, 'top', Math.round(spots[i][1]) + 'px')
            pinWidth(decls, u, win.getComputedStyle(u))
            if (findDecl(decls, 'right')) setDecl(decls, 'right', 'auto')
            if (findDecl(decls, 'bottom')) setDecl(decls, 'bottom', 'auto')
            frEdits[idx] = serializeDecls(decls)
            tally.n++
        })
        if (units.length) applyFrameEdits() // so the next level is measured in its final surroundings
        units.forEach(function (u) {
            var inside = target && u !== target && u.contains(target)
            if (FREEZE_CONTAINERS[u.tagName.toLowerCase()] || inside) freezeLevel(u, false, target, tally, keepFlow)
        })
    }

    function freezeFrame(target, keepFlow) {
        var root = frameRoot(target)
        var tally = { n: 0 }
        if (root) freezeLevel(root, true, target, tally, keepFlow)
        if (frSelIdx != null && frSelIdx in frEdits) get('frStyle').value = frEdits[frSelIdx]
        return tally.n
    }

    // Layout mode: before changing anything on the picked element, pin its group
    // (keepFlow: leave the picked element itself in the flow - used for image sizing)
    function ensureFrozen(decls, cs, keepFlow) {
        if (frMode !== 'layout' || isAbsolute(decls, cs)) return ''
        var n = get('frLock').checked ? freezeFrame(frSelEl, keepFlow) : 0
        return n ? 'Pinned ' + n + ' element' + (n === 1 ? '' : 's') + ' in place so nothing jumps.' : ''
    }

    // Move the picked element. fn gets the current [x, y] and returns the new [x, y].
    function editXY(fn) {
        if (frSelIdx == null || !frSelEl) {
            frStatus('Pick an element first.')
            return
        }
        if (!frDrag) pushUndo() // a drag is one undo step, pushed when it starts
        var before = serializeDecls(parseDecls(get('frStyle').value))
        var cs = win.getComputedStyle(frSelEl)
        var note = ensureFrozen(parseDecls(get('frStyle').value), cs)
        var decls = parseDecls(get('frStyle').value) // the pinning may have changed it
        if (frMode === 'layout' && !isAbsolute(decls, cs)) note += ' ' + makeAbsolute(decls, cs)
        if (frMode === 'layout') reanchor(decls, frSelEl, cs)
        var props = MODES[frMode].props
        var cur = readXY(decls, cs)
        if (cur[0] == null || cur[1] == null) {
            frStatus("Can't move it: " + props.join(' / ') + " isn't in px - edit it in the style box instead.")
            return
        }
        var next = fn(cur)
        props.forEach(function (p, i) {
            if (next[i] === cur[i] || isNaN(next[i])) return
            setDecl(decls, p, Math.round(next[i]) + 'px')
        })
        if (frMode === 'tweak' && next[1] !== cur[1] && cs.display === 'inline') {
            note = "margin-top doesn't move inline elements. Use Position, or add display:inline-block in the style box."
        }
        var after = serializeDecls(decls)
        if (after !== before) {
            get('frStyle').value = after
            onStyleInput()
        }
        frStatus(note.trim())
    }

    // An element anchored with right / bottom would stretch once left / top are added, so
    // switch it over to left / top at the same spot (and drop the old side)
    function reanchor(decls, el, cs) {
        if (!isAbsolute(decls, cs)) return
        var spot = null
        ;[
            ['left', 'right', 0],
            ['top', 'bottom', 1],
        ].forEach(function (a) {
            if (findDecl(decls, a[0]) || !findDecl(decls, a[1])) return
            spot = spot || currentSpot(el, cs)
            setDecl(decls, a[0], Math.round(spot[a[2]]) + 'px')
            for (var i = decls.length - 1; i >= 0; i--) if (decls[i][0] === a[1]) decls.splice(i, 1)
        })
    }

    // ----- Undo, step by step -----
    function snapshot() {
        return JSON.stringify({ s: frEdits, t: frTextEdits })
    }
    function pushUndo() {
        var snap = snapshot()
        if (frHistory[frHistory.length - 1] === snap) return
        frHistory.push(snap)
        if (frHistory.length > 200) frHistory.shift()
    }
    function restoreSnapshot(snap) {
        var st = JSON.parse(snap)
        frEdits = st.s
        var oldText = frTextEdits
        frTextEdits = st.t
        Object.keys(oldText).concat(Object.keys(frTextEdits)).forEach(function (idx) {
            previewText(idx)
        })
        applyFrameEdits()
        frDirty = Object.keys(frEdits).length > 0 || Object.keys(frTextEdits).length > 0
        if (frSelIdx != null) {
            get('frStyle').value = frSelIdx in frEdits ? frEdits[frSelIdx] : styleOf(frNodes[frSelIdx])
            get('frText').value = textOf(frSelIdx)
        }
        refreshXY()
    }
    function undoStep() {
        if (!frHistory.length) return frStatus('Nothing to undo.')
        restoreSnapshot(frHistory.pop())
        frStatus('Undone.')
    }

    function nudgeSelected(dx, dy) {
        editXY(function (c) {
            return [c[0] + dx, c[1] + dy]
        })
    }

    function onStyleInput() {
        if (frSelIdx == null) return
        frEdits[frSelIdx] = get('frStyle').value
        frDirty = true
        applyFrameEdits()
        refreshXY()
    }

    // Show the active mode's X / Y (skips a box you're typing in)
    function refreshXY() {
        var xy =
            frSelEl && frSelEl.isConnected
                ? readXY(parseDecls(get('frStyle').value), win.getComputedStyle(frSelEl))
                : [null, null]
        ;['frX', 'frY'].forEach(function (n, i) {
            var box = get(n)
            if (box.ownerDocument.activeElement === box) return
            box.value = xy[i] == null ? '' : Math.round(xy[i])
        })
        // font size and alignment of the picked element
        var fontBox = get('frFont')
        var live = frSelEl && frSelEl.isConnected
        var cs = live ? win.getComputedStyle(frSelEl) : null
        if (fontBox.ownerDocument.activeElement !== fontBox) {
            fontBox.value = live ? fmtPx(curFontSize(parseDecls(get('frStyle').value), cs)) : ''
        }
        var lhBox = get('frLh')
        if (lhBox.ownerDocument.activeElement !== lhBox) {
            lhBox.value = live ? fmtRatio(curLineHeight(parseDecls(get('frStyle').value), cs)) : ''
        }
        var t = sizeTarget()
        ;[
            ['frImgH', 'height'],
            ['frImgW', 'width'],
        ].forEach(function (b) {
            var box = get(b[0])
            if (box.ownerDocument.activeElement === box) return
            box.value = t ? fmtPx(imgDim(t, b[1])) : ''
        })
        var al = cs ? (/^(start|left)$/.test(cs.textAlign) ? 'left' : cs.textAlign) : ''
        ;[
            ['frAlLeft', 'left'],
            ['frAlCenter', 'center'],
            ['frAlRight', 'right'],
        ].forEach(function (b) {
            var on = b[1] === al
            get(b[0]).style.background = on ? '#9fe8c8' : '#ddd'
            get(b[0]).style.fontWeight = on ? 'bold' : 'normal'
        })
    }

    // ----- Font size and alignment -----
    function fmtPx(v) {
        return String(Math.round(v * 10) / 10)
    }
    function curFontSize(decls, cs) {
        var d = findDecl(decls, 'font-size')
        var v = d ? pxOf(d[1]) : null
        return v != null ? v : parseFloat(cs.fontSize)
    }

    // Change the picked element's style with fn(decls, cs). In Position mode the first change
    // pins the rest of the frame (a different font size changes how tall a line is).
    function editDecls(fn, keepFlow) {
        if (frSelIdx == null || !frSelEl) return frStatus('Pick an element first.')
        pushUndo()
        var cs = win.getComputedStyle(frSelEl)
        var before = serializeDecls(parseDecls(get('frStyle').value))
        var note = ensureFrozen(parseDecls(get('frStyle').value), cs, keepFlow)
        var decls = parseDecls(get('frStyle').value)
        fn(decls, cs)
        var after = serializeDecls(decls)
        if (after !== before) {
            get('frStyle').value = after
            onStyleInput()
        }
        frStatus(note)
    }

    // line-height as a unitless ratio of the font size (the form the Innovid code uses)
    function fmtRatio(v) {
        return String(Math.round(v * 100) / 100)
    }
    function curLineHeight(decls, cs) {
        var d = findDecl(decls, 'line-height')
        if (d) {
            var raw = String(d[1]).trim()
            if (/^[\d.]+$/.test(raw)) return parseFloat(raw)
            var px = pxOf(raw)
            if (px != null) return px / curFontSize(decls, cs)
        }
        var lh = parseFloat(cs.lineHeight) // "normal" gives NaN
        return isNaN(lh) ? 1.2 : lh / parseFloat(cs.fontSize)
    }
    function setLineHeight(v) {
        editDecls(function (decls) {
            setDecl(decls, 'line-height', fmtRatio(Math.max(0.5, v)))
        })
    }
    function bumpLine(delta) {
        editDecls(function (decls, cs) {
            setDecl(decls, 'line-height', fmtRatio(Math.max(0.5, curLineHeight(decls, cs) + delta)))
        })
    }

    function bumpFont(delta) {
        editDecls(function (decls, cs) {
            var v = Math.round(curFontSize(decls, cs) * 2) / 2 // 11.88px (from calc) -> 12
            setDecl(decls, 'font-size', fmtPx(Math.max(1, v + delta)) + 'px')
        })
    }

    function setAlign(a) {
        editDecls(function (decls) {
            setDecl(decls, 'text-align', a)
        })
    }

    // ----- Image size -----
    // The element whose height / width the Image boxes change: the picked <img> or
    // <image-wrapper>, or the one image inside a picked <line> that holds nothing else
    function sizeTarget() {
        if (frSelIdx == null || !frSelEl) return null
        var node = frNodes[frSelIdx]
        if (node.name === 'img' || node.name === 'image-wrapper') return { idx: frSelIdx, el: frSelEl }
        if (node.name !== 'line' || /\S/.test(node.text)) return null
        var kids = frNodes.filter(function (n) {
            return n.parent === node && (n.name === 'img' || n.name === 'image-wrapper')
        })
        var el = kids.length === 1 && frSelEl.querySelector(kids[0].name)
        return el ? { idx: frNodes.indexOf(kids[0]), el: el } : null
    }

    // Current height / width: the style box if it has one, then an <img height="80"> attribute,
    // then however big it is on the banner
    function imgDim(t, prop) {
        var node = frNodes[t.idx]
        var d = findDecl(parseDecls(t.idx in frEdits ? frEdits[t.idx] : styleOf(node)), prop)
        var v = d ? pxOf(d[1]) : null
        if (v != null) return v
        var attr = new RegExp('\\s' + prop + '\\s*=\\s*["\']?(\\d+(?:\\.\\d+)?)').exec(node.tag)
        if (attr) return parseFloat(attr[1])
        return prop === 'height' ? t.el.offsetHeight : t.el.offsetWidth
    }

    function setImgDim(prop, value) {
        var t = sizeTarget()
        if (!t) return frStatus('Pick an image (or the line that only holds one) first.')
        if (t.idx !== frSelIdx) select(t.el) // work on the image itself from here
        editDecls(function (decls) {
            setDecl(decls, prop, fmtPx(Math.max(1, value)) + 'px')
        }, true)
    }

    function bumpImg(delta) {
        var t = sizeTarget()
        if (!t) return frStatus('Pick an image (or the line that only holds one) first.')
        setImgDim('height', imgDim(t, 'height') + delta)
    }

    // ----- Text and line breaks -----
    function innerSource(idx) {
        var n = frNodes[idx]
        if (!n || n.closeStart == null) return null
        return get('frSrc').value.slice(n.end, n.closeStart)
    }

    function textOf(idx) {
        if (idx in frTextEdits) return frTextEdits[idx]
        var s = innerSource(idx)
        return s == null ? '' : s.trim()
    }

    // Show the edited text on the banner (approximate: the template may have wrapped / split it),
    // or put back what the banner had when the edit is gone
    function previewText(idx) {
        var saved = frTextOrig[idx]
        if (idx in frTextEdits) {
            if (!saved) {
                var els = idx == frSelIdx ? frSelTwins : Array.prototype.slice.call(doc.querySelectorAll('[data-ot="' + idx + '"]'))
                saved = frTextOrig[idx] = els.map(function (e) {
                    var t = e.querySelector(':scope > .line-contents') || e
                    return { el: t, html: t.innerHTML }
                })
            }
            saved.forEach(function (s) {
                s.el.innerHTML = frTextEdits[idx]
            })
        } else if (saved) {
            saved.forEach(function (s) {
                s.el.innerHTML = s.html
            })
            delete frTextOrig[idx]
        }
    }

    // Write every edit into the pasted source, so a structural change (like detaching an image)
    // starts from a clean slate. The banner's elements get the final styles directly.
    function bakeEdits() {
        var out = frameOutput(false)
        Object.keys(frEdits).forEach(function (idx) {
            Array.prototype.forEach.call(doc.querySelectorAll('[data-ot="' + idx + '"]'), function (e) {
                var s = frEdits[idx].trim()
                if (s) e.setAttribute('style', s)
                else e.removeAttribute('style')
            })
        })
        get('frSrc').value = out
        setFrame(out)
        frEdits = {}
        frTextEdits = {}
        frTextOrig = {}
        frHistory = []
        applyFrameEdits()
    }

    // Put an <img> that shares a <line> with text into a line of its own, in the same spot
    function detachImage() {
        if (frSelIdx == null || !frSelEl) return frStatus('Pick the image first.')
        var node = frNodes[frSelIdx]
        if (node.name !== 'img') return frStatus('Detach works on an <img> - pick the image.')
        var par = node.parent
        if (!par || par.name !== 'line') return frStatus("That image isn't inside a <line>.")
        if (!/\S/.test(par.text)) return frStatus('That image already has a line of its own.')
        var el = frSelEl
        if (frMode === 'layout' && get('frLock').checked && !isAbsolute(parseDecls(get('frStyle').value), win.getComputedStyle(el))) {
            freezeFrame(el) // pin the lines first, or the text jumps when the image leaves it
        }
        var rect = el.getBoundingClientRect()
        var idxPar = frNodes.indexOf(par)
        var lineEl = el.closest('line')
        var oldIdx = frSelIdx
        bakeEdits()
        node = frNodes[oldIdx]
        par = frNodes[idxPar]
        var src = get('frSrc').value
        var out =
            src.slice(0, par.start) +
            '<line>' + node.tag + '</line>\n' +
            src.slice(par.start, node.start) +
            src.slice(node.end)
        var newLine = doc.createElement('line')
        lineEl.parentNode.insertBefore(newLine, lineEl)
        newLine.appendChild(el)
        get('frSrc').value = out
        setFrame(out)
        clearMarks()
        select(el)
        // same place on screen as before: left / top inside its new line
        var cb = containingBlockOf(el)
        var b = cb.getBoundingClientRect()
        var s = cb.offsetWidth ? b.width / cb.offsetWidth : 1
        var decls = parseDecls(styleOf(frNodes[frSelIdx]))
        ;['left', 'top', 'right', 'bottom', 'margin-left', 'margin-top'].forEach(function (p) {
            for (var i = decls.length - 1; i >= 0; i--) if (decls[i][0] === p) decls.splice(i, 1)
        })
        setDecl(decls, 'position', 'absolute')
        setDecl(decls, 'left', Math.round((rect.left - b.left) / s - cb.clientLeft) + 'px')
        setDecl(decls, 'top', Math.round((rect.top - b.top) / s - cb.clientTop) + 'px')
        frEdits[frSelIdx] = serializeDecls(decls)
        frDirty = true
        get('frStyle').value = frEdits[frSelIdx]
        applyFrameEdits()
        refreshXY()
        frStatus('Image is on its own line now (earlier moves were saved into the code, so Undo starts fresh).')
    }

    function setMode(m) {
        frMode = m
        ;[
            ['frModeTweak', 'tweak'],
            ['frModeLayout', 'layout'],
        ].forEach(function (b) {
            var on = b[1] === m
            get(b[0]).style.background = on ? '#9fe8c8' : '#ddd'
            get(b[0]).style.fontWeight = on ? 'bold' : 'normal'
        })
        get('frModeNote').textContent = MODES[m].note
        refreshXY()
    }

    // ----- Drag the picked element on the banner -----
    function overSelected(e) {
        if (!frSelEl || frPicking || !frSelEl.isConnected || panel.contains(e.target)) return false
        var r = frSelEl.getBoundingClientRect()
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    }

    // Banner px per screen px (1 unless the banner is scaled with a CSS transform)
    function dragScale() {
        var p = frSelEl.offsetParent || doc.body
        var s = p.offsetWidth ? p.getBoundingClientRect().width / p.offsetWidth : 1
        return isFinite(s) && s > 0.05 ? s : 1
    }

    function onDragDown(e) {
        if (e.button !== 0 || !overSelected(e)) return
        stopEvent(e)
        frBlockClick = true // the click that follows mustn't fire the banner's clickthrough
        pushUndo() // the whole drag is one undo step
        frDrag = { sx: e.clientX, sy: e.clientY, scale: dragScale(), start: null }
        try {
            e.target.setPointerCapture(e.pointerId)
        } catch (err) {}
    }

    function onDragMove(e) {
        doc.documentElement.classList.toggle('ot-can-drag', !!frDrag || overSelected(e))
        if (!frDrag) return
        stopEvent(e)
        var dx = (e.clientX - frDrag.sx) / frDrag.scale
        var dy = (e.clientY - frDrag.sy) / frDrag.scale
        if (!frDrag.start && Math.abs(dx) < 2 && Math.abs(dy) < 2) return // still just a click
        editXY(function (cur) {
            if (!frDrag.start) frDrag.start = cur
            return [frDrag.start[0] + dx, frDrag.start[1] + dy]
        })
    }

    function onDragUp(e) {
        if (!frDrag) return
        stopEvent(e)
        frDrag = null
        setTimeout(function () {
            frBlockClick = false
        }, 0)
    }

    function onDragClick(e) {
        if (!frBlockClick) return
        frBlockClick = false
        stopEvent(e)
    }

    // Arrow keys nudge the picked element - from the panel or from the banner
    // (after picking, focus is usually on the banner, especially when popped out).
    // Listens on both the panel and the banner document; when the panel is docked inside
    // the banner a key reaches both, and the defaultPrevented check stops the second nudge.
    function arrowKey(e) {
        if (e.defaultPrevented || frPicking) return
        var tag = e.target.tagName
        if (tag === 'TEXTAREA' || tag === 'INPUT' || e.target.isContentEditable) return
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
            e.preventDefault()
            undoStep()
            return
        }
        if (frSelIdx == null) return
        var k = e.shiftKey ? 10 : 1
        var moves = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }
        if (!moves[e.key]) return
        e.preventDefault()
        nudgeSelected(moves[e.key][0], moves[e.key][1])
    }

    var DRAG_EVENTS = [
        ['pointerdown', onDragDown],
        ['pointermove', onDragMove],
        ['pointerup', onDragUp],
        ['pointercancel', onDragUp],
        ['click', onDragClick],
    ]

    // The pasted source with every edit applied. tidy = also close tags that were left open and
    // collapse repeated style properties. Returns the text; frameOutput.closed says how many
    // closing tags were added.
    function frameOutput(tidy) {
        var src = get('frSrc').value
        var edits = []
        var textRanges = []
        function add(start, end, text) {
            edits.push({ start: start, end: end, text: text, seq: edits.length })
        }
        function inText(from, to) {
            return textRanges.some(function (r) {
                return from >= r[0] && to <= r[1] && !(from === r[1] && to === r[1])
            })
        }
        Object.keys(frTextEdits).forEach(function (idx) {
            var n = frNodes[idx]
            if (!n || n.closeStart == null) return
            textRanges.push([n.end, n.closeStart])
            add(n.end, n.closeStart, frTextEdits[idx])
        })
        frNodes.forEach(function (n, idx) {
            if (inText(n.start, n.end)) return // its text was rewritten
            if (idx in frEdits) {
                var tag = n.tag
                // height / width now live in the style, so an old height="80" attribute would only disagree
                if (n.name === 'img') {
                    parseDecls(frEdits[idx]).forEach(function (d) {
                        if (d[0] === 'height' || d[0] === 'width') {
                            tag = tag.replace(new RegExp('\\s' + d[0] + '\\s*=\\s*("[^"]*"|\'[^\']*\'|[^\\s>/]+)', 'i'), '')
                        }
                    })
                }
                add(n.start, n.end, withStyle(tag, serializeDecls(parseDecls(frEdits[idx]))))
            } else if (tidy && STYLE_ATTR.test(n.tag)) {
                var clean = serializeDecls(parseDecls(styleOf(n)))
                var now = parseDecls(styleOf(n))
                if (parseDecls(clean).length !== now.length) add(n.start, n.end, withStyle(n.tag, clean))
            }
        })
        frameOutput.closed = 0
        if (tidy) {
            frNodes.inserts.forEach(function (ins) {
                if (textRanges.some(function (r) { return ins.pos > r[0] && ins.pos < r[1] })) return
                add(ins.pos, ins.pos, ins.text)
                frameOutput.closed++
            })
        }
        edits
            .sort(function (a, b) {
                return b.start - a.start || b.seq - a.seq // last first, so positions stay valid
            })
            .forEach(function (e) {
                src = src.slice(0, e.start) + e.text + src.slice(e.end)
            })
        return src
    }

    function resetSelection() {
        frSelIdx = null
        frSelEl = null
        frSelTwins = []
        get('frSel').textContent = 'Nothing picked'
        get('frStyle').value = ''
        get('frText').value = ''
        refreshXY()
    }

    // ----- Wiring -----
    get('frToggle').addEventListener('click', function () {
        frOpen = !frOpen
        get('frBox').style.display = frOpen ? 'block' : 'none'
        this.textContent = (frOpen ? '▾' : '▸') + ' Frame editor'
        applyMinimized()
    })

    get('frSrc').addEventListener('input', function () {
        Object.keys(frTextOrig).forEach(function (idx) {
            delete frTextEdits[idx]
            previewText(idx) // give the banner its own text back
        })
        setFrame(this.value)
        var had = Object.keys(frEdits).length + Object.keys(frTextEdits).length
        frEdits = {}
        frTextEdits = {}
        frTextOrig = {}
        frHistory = []
        clearMarks()
        applyFrameEdits()
        resetSelection()
        frDirty = false
        var open = frNodes.inserts.length
        frStatus(
            (had ? 'Frame changed - uncopied moves were cleared. ' : '') +
                (open ? open + ' tag' + (open === 1 ? ' is' : 's are') + ' never closed - Tidy will close them on copy.' : '')
        )
    })
    get('frSrc').addEventListener('keydown', function (e) {
        e.stopPropagation()
    })

    get('frPick').addEventListener('click', function () {
        if (frPicking) stopPick()
        else startPick()
    })

    get('frParent').addEventListener('click', function () {
        if (!frSelEl) return frStatus('Pick an element first.')
        var p = frSelEl.parentElement
        if (p && !frameRoot(p)) p = null // don't climb out of the frame wrapper
        while (p && !mapToSource(p)) p = p.parentElement
        if (p) select(p)
        else frStatus('Already at the outermost element.')
    })

    ;[
        ['frL', -1, 0],
        ['frR', 1, 0],
        ['frU', 0, -1],
        ['frD', 0, 1],
    ].forEach(function (b) {
        get(b[0]).addEventListener('click', function (e) {
            var k = e.shiftKey ? 10 : 1
            nudgeSelected(b[1] * k, b[2] * k)
        })
    })

    panel.tabIndex = -1
    panel.style.outline = 'none'
    panel.addEventListener('keydown', arrowKey)

    get('frModeTweak').addEventListener('click', function () {
        setMode('tweak')
    })
    get('frModeLayout').addEventListener('click', function () {
        setMode('layout')
    })

    ;['frX', 'frY'].forEach(function (n, i) {
        get(n).addEventListener('input', function () {
            var v = parseFloat(this.value)
            if (isNaN(v)) return
            editXY(function (cur) {
                var next = cur.slice()
                next[i] = v
                return next
            })
        })
        get(n).addEventListener('keydown', function (e) {
            e.stopPropagation()
        })
        get(n).addEventListener('blur', refreshXY)
    })

    get('frStyle').addEventListener('input', onStyleInput)
    get('frStyle').addEventListener('keydown', function (e) {
        e.stopPropagation()
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            var delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)
            if (nudgeNumber(this, delta)) e.preventDefault() // its "input" event updates the preview
        }
    })

    get('frCopy').addEventListener('click', function () {
        if (!frNodes.length) return frStatus("Paste the frame's Contents variable first.")
        var out = frameOutput(get('frTidy').checked)
        var closed = frameOutput.closed
        var ta = get('frSrc')
        // The box now holds the finished frame. The preview edits stay live: they're the same as
        // what's in the code now, and Undo still works. (If the text edits added or removed tags,
        // the tag order changed, so bake everything in instead.)
        var tagsBefore = frNodes.length
        ta.value = out
        setFrame(out)
        if (frNodes.length !== tagsBefore) {
            frEdits = {}
            frTextEdits = {}
            frTextOrig = {}
            frHistory = []
            clearMarks()
            applyFrameEdits()
            resetSelection()
        }
        frDirty = false
        copyFrom(ta, this)
        frStatus(
            "Copied" + (closed ? " (closed " + closed + " open tag" + (closed === 1 ? '' : 's') + ')' : '') +
                ". Paste it into this frame's Contents variable in Innovid, then save."
        )
    })

    get('frUndo').addEventListener('click', function () {
        if (!Object.keys(frEdits).length && !Object.keys(frTextEdits).length) return
        pushUndo()
        restoreSnapshot(JSON.stringify({ s: {}, t: {} }))
        frDirty = false
        frStatus('All changes undone.')
    })

    get('frStep').addEventListener('click', undoStep)

    get('frFontDn').addEventListener('click', function (e) {
        bumpFont(e.shiftKey ? -0.5 : -1)
    })
    get('frFontUp').addEventListener('click', function (e) {
        bumpFont(e.shiftKey ? 0.5 : 1)
    })
    get('frFont').addEventListener('input', function () {
        var v = parseFloat(this.value)
        if (isNaN(v) || v <= 0) return
        editDecls(function (decls) {
            setDecl(decls, 'font-size', fmtPx(v) + 'px')
        })
    })
    get('frFont').addEventListener('keydown', function (e) {
        e.stopPropagation()
    })
    get('frFont').addEventListener('blur', refreshXY)
    get('frLhDn').addEventListener('click', function (e) {
        bumpLine(e.shiftKey ? -0.01 : -0.05)
    })
    get('frLhUp').addEventListener('click', function (e) {
        bumpLine(e.shiftKey ? 0.01 : 0.05)
    })
    get('frLh').addEventListener('input', function () {
        var v = parseFloat(this.value)
        if (isNaN(v) || v <= 0) return
        setLineHeight(v)
    })
    get('frLh').addEventListener('keydown', function (e) {
        e.stopPropagation()
    })
    get('frLh').addEventListener('blur', refreshXY)
    get('frAlLeft').addEventListener('click', function () {
        setAlign('left')
    })
    get('frAlCenter').addEventListener('click', function () {
        setAlign('center')
    })
    get('frAlRight').addEventListener('click', function () {
        setAlign('right')
    })
    get('frDetach').addEventListener('click', detachImage)
    get('frImgDn').addEventListener('click', function (e) {
        bumpImg(e.shiftKey ? -5 : -1)
    })
    get('frImgUp').addEventListener('click', function (e) {
        bumpImg(e.shiftKey ? 5 : 1)
    })
    ;[
        ['frImgH', 'height'],
        ['frImgW', 'width'],
    ].forEach(function (b) {
        get(b[0]).addEventListener('input', function () {
            var v = parseFloat(this.value)
            if (!isNaN(v) && v > 0) setImgDim(b[1], v)
        })
        get(b[0]).addEventListener('keydown', function (e) {
            e.stopPropagation()
        })
        get(b[0]).addEventListener('blur', refreshXY)
    })

    get('frText').addEventListener('focus', function () {
        pushUndo()
    })
    get('frText').addEventListener('keydown', function (e) {
        e.stopPropagation()
    })
    get('frText').addEventListener('input', function () {
        if (frSelIdx == null) return
        var orig = (innerSource(frSelIdx) || '').trim()
        if (this.value.trim() === orig) delete frTextEdits[frSelIdx]
        else frTextEdits[frSelIdx] = this.value.trim()
        previewText(frSelIdx)
        frDirty = true
    })

    function initFrameEditor() {
        try {
            panelWin.localStorage.removeItem(FRAME_KEY) // forget any frame 3.4 saved
        } catch (e) {}
        setFrame(get('frSrc').value)
        setMode('layout')
        DRAG_EVENTS.forEach(function (d) {
            doc.addEventListener(d[0], d[1], true)
        })
        doc.addEventListener('keydown', arrowKey)
        frLoop()
    }

    function destroyFrameEditor() {
        stopPick()
        DRAG_EVENTS.forEach(function (d) {
            doc.removeEventListener(d[0], d[1], true)
        })
        doc.removeEventListener('keydown', arrowKey)
        doc.documentElement.classList.remove('ot-can-drag')
        win.cancelAnimationFrame(frRaf)
        frTextEdits = {}
        Object.keys(frTextOrig).forEach(previewText) // give the banner its own text back
        clearMarks()
        frameStyle.remove()
        pickStyle.remove()
        selBox.remove()
        hovBox.remove()
    }

    // ---------- Minimize ----------
    // A panel stuck inside a short banner starts minimized so it doesn't cover the whole ad
    var minimized = inBanner && (win.innerHeight < 300 || win.innerWidth < 300)

    function applyMinimized() {
        get('body').style.display = minimized ? 'none' : 'block'
        get('title').style.display = minimized ? 'none' : 'inline'
        panel.style.width = minimized
            ? 'auto'
            : popWin
            ? '100%'
            : frOpen
            ? '300px' // room to read code
            : '170px'
        get('min').textContent = minimized ? '+' : '−'
        get('min').title = minimized ? 'Expand' : 'Minimize'
    }

    get('min').addEventListener('click', function () {
        minimized = !minimized
        applyMinimized()
    })

    get('close').addEventListener('click', destroy)

    // ---------- Drag the panel by its title bar ----------
    // Pointer capture keeps the drag alive when the cursor passes over the banner iframe
    var head = get('head')
    var pdrag = null

    head.addEventListener('pointerdown', function (e) {
        if (popWin || e.target.tagName === 'BUTTON') return
        var r = panel.getBoundingClientRect()
        panel.style.left = r.left + 'px'
        panel.style.top = r.top + 'px'
        panel.style.right = 'auto'
        panel.style.bottom = 'auto'
        pdrag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top }
        head.setPointerCapture(e.pointerId)
        e.preventDefault()
    })

    head.addEventListener('pointermove', function (e) {
        if (!pdrag) return
        panel.style.left = pdrag.ox + e.clientX - pdrag.sx + 'px'
        panel.style.top = pdrag.oy + e.clientY - pdrag.sy + 'px'
    })

    head.addEventListener('pointerup', function () {
        pdrag = null
    })

    // ---------- Pop out / dock ----------
    // Document Picture-in-Picture (always on top) when available, else a regular popup window
    var popWin = null
    var destroyed = false

    // auto = the attempt on load. Browsers only allow pop-ups right after a click, so it
    // can fail quietly (e.g. pasted into the console) - then the ⧉ button does it.
    function popOut(auto) {
        var pip = panelWin === panelWin.top && panelWin.documentPictureInPicture
        var req
        try {
            req = pip
                ? pip.requestWindow(POP_SIZE)
                : Promise.resolve(
                      panelWin.open(
                          '',
                          'OverlayToolV3',
                          'popup,width=' + POP_SIZE.width + ',height=' + POP_SIZE.height
                      )
                  )
        } catch (e) {
            req = Promise.reject(e)
        }

        req.then(function (w) {
            if (!w) throw new Error('popup blocked')
            if (destroyed) return w.close()
            popWin = w
            minimized = false
            w.document.title = 'OverlayToolV3'
            w.document.body.style.cssText = 'margin:0;background:#000;'
            w.document.body.appendChild(panel) // moves the panel, listeners included
            panel.style.cssText = POP_CSS
            get('frSrc').style.height = '110px' // room to read code, even if it was docked in a banner
            get('pop').textContent = '⇲'
            get('pop').title = 'Dock back into the page'
            applyMinimized()
            // Closing the window closes the tool. (⇲ docks first, so popWin is already null then.)
            w.addEventListener('pagehide', function () {
                if (popWin === w) destroy()
            })
        }).catch(function (err) {
            console.warn(
                'OverlayToolV3: could not pop out (' + err.message + '). ' +
                    'Click ⧉ to try again, allow popups for this site, or open the banner on its own page.'
            )
            // A plain page on load: it just needs a click first, the ⧉ button will do it
            if (auto && panelWin === panelWin.top) return
            // Usually: the banner sits in a sandboxed, different-origin iframe that may not open windows.
            // Offer the banner's own address instead - opened as its own tab, the tool has room again.
            get('popNote').style.display = 'block'
            get('popUrl').value = win.location.href
            console.log('OverlayToolV3: open the banner on its own page: ' + win.location.href)
            if (auto) return // on load, leave a tiny banner's panel minimized rather than cover the ad
            minimized = false
            applyMinimized()
            get('popUrl').focus()
            get('popUrl').select()
        })
    }

    function dock() {
        if (!popWin) return
        var w = popWin
        popWin = null
        if (destroyed) return
        panelDoc.body.appendChild(panel)
        panel.style.cssText = DOCK_CSS
        get('frSrc').style.height = inBanner ? '60px' : '110px'
        get('pop').textContent = '⧉'
        get('pop').title = 'Pop out to its own window'
        applyMinimized()
        if (!w.closed) w.close()
    }

    get('pop').addEventListener('click', function () {
        if (popWin) dock()
        else popOut(false)
    })

    // ---------- Timeline controls ----------
    var raf = 0

    function isDone() {
        return tl.progress() >= 1
    }

    function seekTo(t) {
        tl.seek(Math.max(0, Math.min(tl.duration(), t)))
        tl.pause()
    }

    // Keep scrubber, time readout and play button in sync with the timeline
    function tick() {
        var d = tl.duration()
        var t = tl.time()
        var scrub = get('scrub')
        var label = tl.paused() || isDone() ? PLAY : PAUSE
        var time = t.toFixed(2) + ' / ' + d.toFixed(2) + 's'
        if (scrub.max != d) scrub.max = d
        if (scrub.value != t) scrub.value = t
        if (get('tlTime').textContent !== time) get('tlTime').textContent = time
        if (get('play').textContent !== label) get('play').textContent = label
        raf = win.requestAnimationFrame(tick)
    }

    if (tl) {
        get('scrub').addEventListener('input', function () {
            seekTo(parseFloat(this.value))
        })
        get('back').addEventListener('click', function () {
            seekTo(tl.time() - STEP)
        })
        get('fwd').addEventListener('click', function () {
            seekTo(tl.time() + STEP)
        })
        get('play').addEventListener('click', function () {
            if (!tl.paused() && !isDone()) {
                tl.pause()
            } else {
                if (isDone()) tl.seek(0)
                tl.play()
            }
        })
        get('helpers').addEventListener('change', updateHelperCss)
        tick()
    } else {
        get('tlBox').style.display = 'none'
        get('tlTime').textContent = 'no banner.mainTL'
    }

    get('catchall').addEventListener('change', updateHelperCss)
    updateHelperCss()
    get('sheenDebug').addEventListener('change', updateDebugClasses)
    get('designRules').addEventListener('change', updateDebugClasses)
    updateDebugClasses()

    // ---------- Guides (alignment aids; overlay only, never exported) ----------
    var GUIDE_COLOR = '#00e5ff'
    var THIRD_COLOR = '#ff4fd8'
    var guides = [] // { v: true (vertical) | false, pos: banner px, el, line, handle }
    var guideLayer = doc.createElement('div')
    guideLayer.style.cssText =
        'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:' + (Z - 1) + ';'
    doc.body.appendChild(guideLayer)
    var thirdEls = []
    for (var ti = 0; ti < 4; ti++) {
        var te = doc.createElement('div')
        te.style.cssText = 'position:fixed;pointer-events:none;display:none;background:' + THIRD_COLOR + ';opacity:0.8;'
        guideLayer.appendChild(te)
        thirdEls.push(te)
    }

    function bannerRect() {
        var b = doc.getElementById('banner') || doc.querySelector('.frame')
        if (!b) return null
        var r = b.getBoundingClientRect()
        if (!r.width) return null
        // banner px -> screen px (handles a scaled preview)
        var k = b.offsetWidth ? r.width / b.offsetWidth : 1
        return { l: r.left, t: r.top, w: r.width, h: r.height, k: k, bw: r.width / k, bh: r.height / k }
    }

    function layoutGuides() {
        var r = bannerRect()
        var showThirds = get('gdThirds').checked
        thirdEls.forEach(function (e, i) {
            if (!r || !showThirds) return (e.style.display = 'none')
            var vert = i < 2
            var f = (i % 2 + 1) / 3
            e.style.display = 'block'
            e.style.left = (vert ? r.l + r.w * f : r.l) + 'px'
            e.style.top = (vert ? r.t : r.t + r.h * f) + 'px'
            e.style.width = vert ? '1px' : r.w + 'px'
            e.style.height = vert ? r.h + 'px' : '1px'
        })
        guides.forEach(function (g) {
            if (!r) return (g.el.style.display = 'none')
            g.el.style.display = 'block'
            var s = g.pos * r.k
            g.el.style.left = (g.v ? r.l + s : r.l) + 'px'
            g.el.style.top = (g.v ? r.t : r.t + s) + 'px'
            g.line.style.cssText =
                'position:absolute;left:0;top:0;pointer-events:none;background:' + GUIDE_COLOR + ';' +
                (g.v ? 'width:1px;height:' + r.h + 'px;' : 'height:1px;width:' + r.w + 'px;')
            g.handle.style.cssText =
                'position:absolute;width:11px;height:11px;box-sizing:border-box;pointer-events:auto;' +
                'background:' + GUIDE_COLOR + ';border:1px solid #003c46;border-radius:2px;touch-action:none;' +
                (g.v ? 'left:-5px;top:0;cursor:ew-resize;' : 'left:0;top:-5px;cursor:ns-resize;')
        })
    }
    function round1(n) {
        return Math.round(n * 10) / 10
    }
    function renderGuideList() {
        var list = get('gdList')
        list.innerHTML = ''
        guides.forEach(function (g, i) {
            var rowEl = panelDoc.createElement('div')
            rowEl.style.cssText = 'display:flex;gap:4px;align-items:center;margin-top:4px;'
            rowEl.innerHTML =
                '<span style="width:12px;color:' + GUIDE_COLOR + ';">' + (g.v ? 'X' : 'Y') + '</span>' +
                '<input type="number" step="1" style="' + numIn + '">' +
                '<button title="Remove" style="' + tlBtn + 'flex:0 0 22px;">×</button>'
            var inp = rowEl.querySelector('input')
            g.input = inp
            inp.value = round1(g.pos)
            inp.addEventListener('input', function () {
                var v = parseFloat(inp.value)
                if (isNaN(v)) return
                g.pos = v
                layoutGuides()
            })
            rowEl.querySelector('button').addEventListener('click', function () {
                g.el.remove()
                guides.splice(guides.indexOf(g), 1)
                renderGuideList()
            })
            list.appendChild(rowEl)
        })
    }
    function addGuide(vertical) {
        var r = bannerRect()
        var g = { v: vertical, pos: r ? round1((vertical ? r.bw : r.bh) / 2) : 0 }
        g.el = doc.createElement('div')
        g.el.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none;'
        g.line = doc.createElement('div')
        g.handle = doc.createElement('div')
        g.handle.title = 'Drag to move this guide'
        g.el.appendChild(g.line)
        g.el.appendChild(g.handle)
        guideLayer.appendChild(g.el)
        g.handle.addEventListener('pointerdown', function (e) {
            var br = bannerRect()
            if (!br) return
            e.preventDefault()
            e.stopPropagation()
            g.handle.setPointerCapture(e.pointerId)
            function move(ev) {
                var rr = bannerRect()
                if (!rr) return
                g.pos = round1((g.v ? ev.clientX - rr.l : ev.clientY - rr.t) / rr.k)
                if (g.input) g.input.value = g.pos
                layoutGuides()
            }
            function up(ev) {
                g.handle.removeEventListener('pointermove', move)
                g.handle.removeEventListener('pointerup', up)
                try { g.handle.releasePointerCapture(ev.pointerId) } catch (x) {}
            }
            g.handle.addEventListener('pointermove', move)
            g.handle.addEventListener('pointerup', up)
        })
        guides.push(g)
        renderGuideList()
        layoutGuides()
    }
    get('gdAddV').addEventListener('click', function () { addGuide(true) })
    get('gdAddH').addEventListener('click', function () { addGuide(false) })
    get('gdClear').addEventListener('click', function () {
        guides.forEach(function (g) { g.el.remove() })
        guides = []
        renderGuideList()
    })
    get('gdThirds').addEventListener('change', layoutGuides)
    get('gdToggle').addEventListener('click', function () {
        var hide = get('gdBox').style.display !== 'none'
        get('gdBox').style.display = hide ? 'none' : ''
        this.textContent = (hide ? '▸' : '▾') + ' Guides'
    })
    win.addEventListener('resize', layoutGuides)
    win.addEventListener('scroll', layoutGuides, true)
    var guideTick = win.setInterval(layoutGuides, 500) // banner can move without an event (layout shifts)
    layoutGuides()

    // ---------- Screengrab (1x JPG of the banner) ----------
    function grabStatus(t) {
        get('grabStatus').textContent = t || ''
    }
    // The banner's rectangle in panelWin's viewport (adds up iframe offsets when the banner is in an iframe)
    function bannerRectInTop() {
        var b = doc.getElementById('banner') || doc.querySelector('.frame')
        if (!b) return null
        var r = b.getBoundingClientRect()
        var x = r.left,
            y = r.top,
            w = win
        while (w !== panelWin) {
            var fe = w.frameElement
            if (!fe) return null
            var fr = fe.getBoundingClientRect()
            x += fr.left + fe.clientLeft
            y += fr.top + fe.clientTop
            w = w.parent
        }
        return { x: x, y: y, w: r.width, h: r.height, bw: b.offsetWidth || r.width, bh: b.offsetHeight || r.height }
    }
    function nextPaint() {
        return new Promise(function (res) {
            panelWin.requestAnimationFrame(function () {
                panelWin.requestAnimationFrame(function () {
                    setTimeout(res, 120)
                })
            })
        })
    }
    function saveGrab() {
        var md = panelWin.navigator.mediaDevices
        if (!md || !md.getDisplayMedia) return grabStatus('This browser cannot take screengrabs.')
        if (!bannerRectInTop()) return grabStatus('Could not find the banner.')
        grabStatus("Pick the banner's TAB in the browser prompt (Chrome Tab list), then Share…")
        var hidden = [img, guideLayer]
        var panelWasShown = panel.style.visibility
        var stream, video
        var done = function () {
            if (stream) stream.getTracks().forEach(function (t) { t.stop() })
            if (video) video.remove()
            hidden.forEach(function (n) { n.style.visibility = '' })
            panel.style.visibility = panelWasShown
        }
        // No preferCurrentTab: from the pop-out that would offer only the pop-out itself.
        // Leave the choice to the user and ask for tabs first (windows / screens hidden)
        md.getDisplayMedia({
            video: { displaySurface: 'browser' },
            audio: false,
            monitorTypeSurfaces: 'exclude',
            surfaceSwitching: 'exclude',
        })
            .then(function (st) {
                var surface = st.getVideoTracks()[0].getSettings().displaySurface
                if (surface && surface !== 'browser') {
                    st.getTracks().forEach(function (t) { t.stop() })
                    throw new Error('Pick the banner\'s browser TAB, not a window or screen, so the banner can be cropped out.')
                }
                stream = st
                video = panelDoc.createElement('video')
                video.muted = true
                video.srcObject = st
                video.style.cssText = 'position:fixed;left:-99999px;top:0;'
                panelDoc.body.appendChild(video)
                return video.play()
            })
            .then(function () {
                hidden.forEach(function (n) { n.style.visibility = 'hidden' })
                if (panelDoc === doc) panel.style.visibility = 'hidden' // docked inside the page: keep it out of the shot
                return nextPaint()
            })
            .then(function () {
                var r = bannerRectInTop()
                if (!r || !video.videoWidth) throw new Error('no picture')
                var k = video.videoWidth / panelWin.innerWidth // capture pixels per CSS pixel
                var c = panelDoc.createElement('canvas')
                c.width = Math.round(r.bw)
                c.height = Math.round(r.bh)
                var g = c.getContext('2d')
                g.fillStyle = '#fff'
                g.fillRect(0, 0, c.width, c.height)
                g.imageSmoothingQuality = 'high'
                g.drawImage(video, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, c.width, c.height)
                var name =
                    'banner_' + c.width + 'x' + c.height + (tl ? '_t' + tl.time().toFixed(2) + 's' : '') + '.jpg'
                done()
                c.toBlob(
                    function (blob) {
                        var a = panelDoc.createElement('a')
                        a.href = URL.createObjectURL(blob)
                        a.download = name
                        panelDoc.body.appendChild(a)
                        a.click()
                        a.remove()
                        grabStatus('Saved ' + name + ' (' + c.width + 'x' + c.height + ')')
                    },
                    'image/jpeg',
                    0.95
                )
            })
            .catch(function (err) {
                done()
                grabStatus(
                    err && err.name === 'NotAllowedError'
                        ? 'Screengrab cancelled (or blocked here - allow screen sharing, or open the banner on its own page).'
                        : 'Screengrab failed: ' + (err && err.message)
                )
            })
    }
    get('grab').addEventListener('click', saveGrab)

    initFrameEditor()
    applyMinimized()
    try {
        panelWin.localStorage.removeItem('overlayToolLiveCss') // leftover from 3.2 / 3.3
    } catch (e) {}

    // ---------- Exit ----------
    function destroy() {
        if (destroyed) return
        if (frDirty && frNodes.length) {
            try {
                console.log(
                    'OverlayToolV3: closed with uncopied moves. Your frame, for Innovid:\n\n' + frameOutput(true)
                )
            } catch (e) {}
        }
        try {
            panelWin.localStorage.removeItem(FRAME_KEY)
        } catch (e) {}
        destroyed = true
        doc.removeEventListener('dragover', onDragOver)
        doc.removeEventListener('dragleave', onDragLeave)
        doc.removeEventListener('drop', onDrop)
        doc.removeEventListener('paste', onPaste)
        if (popWin) {
            var w = popWin
            dock()
            w.close()
        }
        win.cancelAnimationFrame(raf)
        img.remove()
        win.clearInterval(guideTick)
        win.removeEventListener('resize', layoutGuides)
        win.removeEventListener('scroll', layoutGuides, true)
        guideLayer.remove()
        panel.remove()
        helperStyle.remove()
        destroyFrameEditor()
        doc.documentElement.classList.remove(
            LAYOUT_MODE_CLASS,
            SWAP_DEBUG_CLASS,
            SHEEN_DEBUG_CLASS,
            SHOW_DEBUG_CLASS
        )
        if (tl)
            tl.play() // leave the banner running, like INK LayoutHelper did
        ;[window, win, panelWin].forEach(function (w) {
            delete w.__overlayToolV3
        })
        console.log('OverlayToolV3.9.1 closed')
    }

    var api = { destroy: destroy }
    ;[window, win, panelWin].forEach(function (w) {
        w.__overlayToolV3 = api
    })

    console.log(
        'OverlayToolV3.9.1 loaded' +
            (inBanner ? '' : ' - comp in banner iframe, panel in outer page')
    )
    console.log(
        tl
            ? 'Timeline found: ' + tl.duration().toFixed(2) + 's'
            : 'No window.banner.mainTL found - comp overlay only'
    )
    if (minimized)
        console.log(
            'Small banner: panel started minimized. Click ⧉ to pop it out into its own window.'
        )

    popOut(true)
})()
