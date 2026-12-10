// ============================================
// BannerGrab v1.2.0
// ============================================
// Paste into the browser console (or load as a bookmarklet) while previewing a banner.
// A small "BannerGrab" box appears in the bottom-left of the page.
//
// - Timeline (needs the banner's GSAP timeline): drag the scrubber, ▶ / ❚❚ play-pause,
//   ⏪ / ⏩ step 0.5s, ⏮ / ⏭ jump to the previous / next frame's settled moment
// - "Grab frame": saves the banner exactly as it looks right now, at 1x (the banner's own
//   pixel size), as a JPG (or PNG). The timeline is paused at the moment you click.
// - "Grab all frames": steps through every frame of the banner (each frame's settled moment)
//   and saves them together in ONE .zip, one image per frame.
//
// Size: 1x (the banner's own pixel size), 2x or 4x. The picture can only be as sharp as the
// browser shows it: on a normal screen 2x / 4x are scaled up from the capture. For real extra
// detail, zoom the browser (Ctrl +) to 200% / 400% first, as long as the banner still fits the window.
// Black edges that some captures have at the sides are trimmed off.
//
// The browser asks once per grab: "Allow this tab to be seen?" - click Allow. Because the
// button lives in the banner's own tab, Chrome offers THIS tab directly (no tab list).
// The picture is cropped to the banner by Chrome itself (Region Capture), falling back
// to a calculated crop. A blank or uniform picture is reported as an error, never saved.
//
// Hidden while grabbing: this box. If the Overlay Tool's comp is showing, it will appear
// in the picture - untick "Show comp" first.
//
// Version name (from ?configurationName= in the preview address) is added to file names.
// Safe to re-paste: any previous copy is removed first.
// ============================================

;(function () {
    var VERSION = '1.2.0'
    var Z = 2147483647
    var SETTLE = 1.0 // seconds after a frame's "Rest" label that "Grab all" captures

    // ---------- Find the banner ----------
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

    var found = findBannerWin(window)
    var win = found || window
    var doc = win.document
    var panelWin = topAccessibleWin(win)
    var panelDoc = panelWin.document
    var tl = (found && found.banner && found.banner.mainTL) || null

    try {
        if (panelWin.__bannerGrab) panelWin.__bannerGrab.destroy()
    } catch (e) {}

    function bannerEl() {
        return doc.getElementById('banner') || doc.querySelector('.frame')
    }

    // ---------- Small helpers ----------
    function sleep(ms) {
        return new Promise(function (res) {
            setTimeout(res, ms)
        })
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
    function fileSafe(s) {
        return String(s || '')
            .replace(/[^\w.-]+/g, '_')
            .replace(/^_+|_+$/g, '')
    }
    function versionName() {
        try {
            var v = new URLSearchParams(panelWin.location.search).get('configurationName')
            return fileSafe(v)
        } catch (e) {
            return ''
        }
    }
    function saveBlob(blob, name) {
        var a = panelDoc.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = name
        panelDoc.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(function () {
            URL.revokeObjectURL(a.href)
        }, 10000)
    }

    // ---------- Minimal ZIP writer (stored, no compression) ----------
    var CRC_TABLE = (function () {
        var t = []
        for (var n = 0; n < 256; n++) {
            var c = n
            for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
            t[n] = c >>> 0
        }
        return t
    })()
    function crc32(bytes) {
        var c = 0xffffffff
        for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
        return (c ^ 0xffffffff) >>> 0
    }
    function makeZip(files) {
        // files: [{ name, bytes: Uint8Array }]
        var enc = new TextEncoder()
        var now = new Date()
        var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
        var dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
        var chunks = []
        var central = []
        var offset = 0
        files.forEach(function (f) {
            var nameBytes = enc.encode(f.name)
            var crc = crc32(f.bytes)
            var lh = new DataView(new ArrayBuffer(30))
            lh.setUint32(0, 0x04034b50, true)
            lh.setUint16(4, 20, true)
            lh.setUint16(6, 0x0800, true) // UTF-8 names
            lh.setUint16(8, 0, true) // stored
            lh.setUint16(10, dosTime, true)
            lh.setUint16(12, dosDate, true)
            lh.setUint32(14, crc, true)
            lh.setUint32(18, f.bytes.length, true)
            lh.setUint32(22, f.bytes.length, true)
            lh.setUint16(26, nameBytes.length, true)
            lh.setUint16(28, 0, true)
            chunks.push(new Uint8Array(lh.buffer), nameBytes, f.bytes)
            var ch = new DataView(new ArrayBuffer(46))
            ch.setUint32(0, 0x02014b50, true)
            ch.setUint16(4, 20, true)
            ch.setUint16(6, 20, true)
            ch.setUint16(8, 0x0800, true)
            ch.setUint16(10, 0, true)
            ch.setUint16(12, dosTime, true)
            ch.setUint16(14, dosDate, true)
            ch.setUint32(16, crc, true)
            ch.setUint32(20, f.bytes.length, true)
            ch.setUint32(24, f.bytes.length, true)
            ch.setUint16(28, nameBytes.length, true)
            ch.setUint32(42, offset, true)
            central.push(new Uint8Array(ch.buffer), nameBytes)
            offset += 30 + nameBytes.length + f.bytes.length
        })
        var centralSize = central.reduce(function (n, c) {
            return n + c.length
        }, 0)
        var end = new DataView(new ArrayBuffer(22))
        end.setUint32(0, 0x06054b50, true)
        end.setUint16(8, files.length, true)
        end.setUint16(10, files.length, true)
        end.setUint32(12, centralSize, true)
        end.setUint32(16, offset, true)
        return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' })
    }

    // ---------- UI ----------
    var box = panelDoc.createElement('div')
    box.setAttribute('data-bannergrab', '1')
    box.style.cssText =
        'position:fixed;left:12px;bottom:12px;z-index:' +
        Z +
        ';width:200px;box-sizing:border-box;padding:6px 8px;border-radius:6px;' +
        'background:rgba(0,0,0,0.88);color:#fff;font:11px/1.35 monospace;text-align:left;'
    var btn =
        'display:block;width:100%;box-sizing:border-box;margin:4px 0;padding:5px 0;cursor:pointer;' +
        'font:12px/1 sans-serif;background:#ddd;color:#111;border:1px solid #888;border-radius:3px;'
    var tbtn =
        'flex:1;padding:3px 0;cursor:pointer;font:12px/1 sans-serif;background:#ddd;color:#111;border:1px solid #888;border-radius:3px;'
    box.innerHTML =
        '<div data-el="head" style="display:flex;justify-content:space-between;cursor:move;touch-action:none;">' +
        '<b>BannerGrab ' +
        VERSION +
        '</b><button data-el="close" title="Close" style="background:none;border:0;color:#fff;cursor:pointer;font:bold 14px/1 sans-serif;padding:0 3px;">×</button></div>' +
        '<div data-el="tlBox" style="margin:5px 0 2px;">' +
        '<input data-el="scrub" type="range" min="0" max="0" step="0.01" value="0" style="width:100%;margin:0 0 3px;">' +
        '<div style="display:flex;gap:3px;">' +
        '<button data-el="pf" title="Previous frame (settled moment)" style="' + tbtn + '">⏮</button>' +
        '<button data-el="back" title="Back 0.5s" style="' + tbtn + '">⏪</button>' +
        '<button data-el="play" title="Play / pause" style="' + tbtn + 'font-weight:bold;">▶︎</button>' +
        '<button data-el="fwd" title="Forward 0.5s" style="' + tbtn + '">⏩</button>' +
        '<button data-el="nf" title="Next frame (settled moment)" style="' + tbtn + '">⏭</button></div>' +
        '<div data-el="tlTime" style="color:#aaa;text-align:center;margin-top:2px;">–</div></div>' +
        '<button data-el="one" style="' +
        btn +
        '">📷 Grab frame</button>' +
        '<button data-el="all" style="' +
        btn +
        '">🎞 Grab all frames (.zip)</button>' +
        '<label style="display:block;margin:3px 0;">Format ' +
        '<select data-el="fmt" style="font:11px monospace;"><option value="jpg" selected>JPG</option><option value="png">PNG</option></select>' +
        ' Size <select data-el="scale" style="font:11px monospace;"><option value="1" selected>1x</option><option value="2">2x</option><option value="4">4x</option></select></label>' +
        '<div data-el="status" style="color:#fc6;min-height:14px;word-break:break-word;"></div>'
    panelDoc.body.appendChild(box)
    var els = {}
    Array.prototype.forEach.call(box.querySelectorAll('[data-el]'), function (n) {
        els[n.getAttribute('data-el')] = n
    })
    function status(t) {
        els.status.textContent = t || ''
    }
    if (!tl) els.all.title = 'Needs the banner timeline (window.banner.mainTL)'

    // drag by the title
    ;(function () {
        var dx, dy, dragging
        els.head.addEventListener('pointerdown', function (e) {
            if (e.target === els.close) return
            var r = box.getBoundingClientRect()
            dx = e.clientX - r.left
            dy = e.clientY - r.top
            dragging = true
            els.head.setPointerCapture(e.pointerId)
        })
        els.head.addEventListener('pointermove', function (e) {
            if (!dragging) return
            box.style.left = e.clientX - dx + 'px'
            box.style.top = e.clientY - dy + 'px'
            box.style.bottom = 'auto'
        })
        els.head.addEventListener('pointerup', function () {
            dragging = false
        })
    })()

    // ---------- Capture ----------
    var stream = null
    var video = null
    var busy = false

    // Banner rectangle in panelWin's viewport (adds iframe offsets) - fallback crop only
    function bannerRectInTop() {
        var b = bannerEl()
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
        return { x: x, y: y, w: r.width, h: r.height }
    }

    function openCapture() {
        var md = panelWin.navigator.mediaDevices
        if (!md || !md.getDisplayMedia) return Promise.reject(new Error('This browser cannot capture the tab.'))
        return md
            .getDisplayMedia({
                video: { displaySurface: 'browser', width: { max: 7680 }, height: { max: 4320 } },
                audio: false,
                preferCurrentTab: true,
                selfBrowserSurface: 'include',
                surfaceSwitching: 'exclude',
                monitorTypeSurfaces: 'exclude',
            })
            .then(function (st) {
                stream = st
                var track = st.getVideoTracks()[0]
                var surface = track.getSettings().displaySurface
                if (surface && surface !== 'browser') throw new Error("Pick this TAB, not a window or screen.")
                video = panelDoc.createElement('video')
                video.muted = true
                video.srcObject = st
                video.style.cssText = 'position:fixed;left:-99999px;top:0;'
                panelDoc.body.appendChild(video)
                return video.play().then(function () {
                    return track
                })
            })
            .then(function (track) {
                // Ask Chrome to crop the capture to the banner. Falls back to a calculated crop.
                var b = bannerEl()
                var CT = (b && b.ownerDocument.defaultView.CropTarget) || panelWin.CropTarget
                if (!b || !CT || !track.cropTo) {
                    cropped = false
                    return
                }
                return CT.fromElement(b)
                    .then(function (target) {
                        return track.cropTo(target)
                    })
                    .then(function () {
                        cropped = true
                    })
                    .catch(function () {
                        cropped = false
                    })
            })
    }
    var cropped = false

    function closeCapture() {
        if (stream)
            stream.getTracks().forEach(function (t) {
                t.stop()
            })
        if (video) video.remove()
        stream = null
        video = null
        cropped = false
    }

    function nextVideoFrame() {
        return new Promise(function (res) {
            var done = false
            function fin() {
                if (!done) {
                    done = true
                    res()
                }
            }
            if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(fin)
            setTimeout(fin, 500) // a still picture may deliver no new frame
        })
    }

    // Draw the current video frame, cropped to the banner, into a canvas at 1x
    function scaleValue() {
        return +els.scale.value || 1
    }
    // Black columns / rows along the edges of a capture (a crop that is a hair too big) are not part of the banner
    function trimBlack(src) {
        var w = src.width,
            h = src.height
        var d = src.getContext('2d').getImageData(0, 0, w, h).data
        function dark(i) {
            return d[i] < 22 && d[i + 1] < 22 && d[i + 2] < 22
        }
        function colDark(x) {
            for (var y = 0; y < h; y += 2) if (!dark((y * w + x) * 4)) return false
            return true
        }
        function rowDark(y) {
            for (var x = 0; x < w; x += 2) if (!dark((y * w + x) * 4)) return false
            return true
        }
        var maxX = Math.ceil(w * 0.04),
            maxY = Math.ceil(h * 0.08)
        var l = 0,
            r = 0,
            t = 0,
            bm = 0
        while (l < maxX && colDark(l)) l++
        while (r < maxX && colDark(w - 1 - r)) r++
        while (t < maxY && rowDark(t)) t++
        while (bm < maxY && rowDark(h - 1 - bm)) bm++
        return { x: l, y: t, w: w - l - r, h: h - t - bm }
    }

    function frameToCanvas() {
        var b = bannerEl()
        if (!b) throw new Error('Could not find the banner.')
        var cssW = Math.round(b.offsetWidth || b.getBoundingClientRect().width)
        var cssH = Math.round(b.offsetHeight || b.getBoundingClientRect().height)
        var sc = scaleValue()
        var w = cssW * sc,
            h = cssH * sc
        if (!video.videoWidth) throw new Error('No picture came from the capture.')
        // 1. the banner's pixels, at the capture's own resolution
        var sx = 0,
            sy = 0,
            sw = video.videoWidth,
            sh = video.videoHeight
        if (cropped) {
            // Chrome already cropped the stream to the banner: check the shape is right
            var ratio = video.videoWidth / video.videoHeight
            if (Math.abs(ratio / (cssW / cssH) - 1) > 0.03) throw new Error('The crop does not match the banner (try again).')
        } else {
            var r = bannerRectInTop()
            if (!r) throw new Error('Could not locate the banner in the page.')
            var k = video.videoWidth / panelWin.innerWidth
            sx = Math.max(0, Math.round(r.x * k))
            sy = Math.max(0, Math.round(r.y * k))
            sw = Math.min(video.videoWidth - sx, Math.round(r.w * k))
            sh = Math.min(video.videoHeight - sy, Math.round(r.h * k))
        }
        var raw = panelDoc.createElement('canvas')
        raw.width = sw
        raw.height = sh
        raw.getContext('2d').drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh)
        // 2. drop black edge columns / rows, 3. scale to the chosen size
        var tr = trimBlack(raw)
        var c = panelDoc.createElement('canvas')
        c.width = w
        c.height = h
        var g = c.getContext('2d')
        g.fillStyle = '#fff'
        g.fillRect(0, 0, w, h)
        g.imageSmoothingQuality = 'high'
        g.drawImage(raw, tr.x, tr.y, tr.w, tr.h, 0, 0, w, h)
        c.__native = sw / cssW // how many capture pixels per banner pixel (sharpness available)
        c.__css = [cssW, cssH]
        assertNotBlank(c)
        return c
    }

    // Refuse a uniform (blank) picture instead of saving it
    function assertNotBlank(c) {
        var s = panelDoc.createElement('canvas')
        s.width = 24
        s.height = 12
        var g = s.getContext('2d')
        g.drawImage(c, 0, 0, 24, 12)
        var d = g.getImageData(0, 0, 24, 12).data
        var min = 765, // R+G+B sums run 0-765
            max = 0
        for (var i = 0; i < d.length; i += 4) {
            var v = d[i] + d[i + 1] + d[i + 2]
            if (v < min) min = v
            if (v > max) max = v
        }
        if (max - min < 12) throw new Error('The picture came out blank - nothing was saved. Is the banner visible in this tab?')
    }

    function toBlob(c, fmt) {
        return new Promise(function (res) {
            c.toBlob(res, fmt === 'png' ? 'image/png' : 'image/jpeg', 0.95)
        })
    }
    function ext() {
        return els.fmt.value === 'png' ? 'png' : 'jpg'
    }
    function baseName(c) {
        var v = versionName()
        var sc = scaleValue()
        return 'banner_' + (v ? v + '_' : '') + c.__css[0] + 'x' + c.__css[1] + (sc > 1 ? '@' + sc + 'x' : '')
    }
    function sharpNote(c) {
        var sc = scaleValue()
        return sc > 1 && c.__native < sc * 0.95
            ? ' - note: the capture was only ' + c.__native.toFixed(1) + 'x sharp, so this is scaled up. Zoom the browser to ' + sc * 100 + '% first for real detail.'
            : ''
    }

    function withTimeline(fn) {
        // keep the banner's play state and position, and restore them afterwards
        var wasPlaying = tl ? !tl.paused() : false
        var t0 = tl ? tl.time() : 0
        if (tl) tl.pause()
        return Promise.resolve()
            .then(fn)
            .then(
                function (r) {
                    if (tl) {
                        tl.time(t0)
                        if (wasPlaying) tl.play()
                    }
                    return r
                },
                function (e) {
                    if (tl) {
                        tl.time(t0)
                        if (wasPlaying) tl.play()
                    }
                    throw e
                }
            )
    }

    function grabOne() {
        var time = tl ? tl.time() : null // the click moment: pause before the prompt so it stays put
        var fmt = els.fmt.value
        return withTimeline(function () {
            status('Click Allow in the browser prompt…')
            return openCapture()
                .then(function () {
                    box.style.visibility = 'hidden'
                    return nextPaint().then(nextVideoFrame)
                })
                .then(function () {
                    var c = frameToCanvas()
                    box.style.visibility = ''
                    var name = baseName(c) + (time !== null ? '_t' + time.toFixed(2) + 's' : '') + '.' + ext()
                    return toBlob(c, fmt).then(function (blob) {
                        saveBlob(blob, name)
                        status('Saved ' + name + sharpNote(c))
                    })
                })
        })
    }

    function frameTimes() {
        // each frame's settled moment: just after its "Rest" label, always before its exit starts
        var out = []
        Object.keys(tl.labels).forEach(function (k) {
            var m = /^frame(\d+)Rest$/.exec(k)
            if (!m) return
            var n = +m[1]
            var t = tl.labels[k] + SETTLE
            var exitAt = tl.labels['frame' + n]
            if (typeof exitAt === 'number' && t > exitAt - 0.15) t = Math.max(tl.labels[k], exitAt - 0.15)
            out.push({ n: n, t: t })
        })
        out.sort(function (a, b) {
            return a.n - b.n
        })
        return out
    }

    function grabAll() {
        if (!tl) return Promise.reject(new Error('This page has no banner timeline (window.banner.mainTL).'))
        var times = frameTimes()
        if (!times.length) return Promise.reject(new Error('No frames found on the timeline.'))
        var fmt = els.fmt.value
        var files = []
        var lastCanvas = null
        var enc = fmt === 'png' ? 'png' : 'jpg'
        return withTimeline(function () {
            status('Click Allow in the browser prompt…')
            return openCapture().then(function () {
                box.style.visibility = 'hidden'
                var base = null
                var chain = Promise.resolve()
                times.forEach(function (f, i) {
                    chain = chain
                        .then(function () {
                            tl.time(f.t, false)
                            return nextPaint().then(nextVideoFrame).then(nextPaint).then(nextVideoFrame)
                        })
                        .then(function () {
                            var c = frameToCanvas()
                            lastCanvas = c
                            base = base || baseName(c)
                            return toBlob(c, fmt).then(function (blob) {
                                return blob.arrayBuffer().then(function (buf) {
                                    files.push({ name: base + '_frame' + f.n + '.' + enc, bytes: new Uint8Array(buf) })
                                })
                            })
                        })
                })
                return chain.then(function () {
                    box.style.visibility = ''
                    var zipName = (base || 'banner') + '_frames.zip'
                    saveBlob(makeZip(files), zipName)
                    status('Saved ' + zipName + ' (' + files.length + ' frames)' + (lastCanvas ? sharpNote(lastCanvas) : ''))
                })
            })
        })
    }

    function run(fn) {
        if (busy) return
        busy = true
        els.one.disabled = els.all.disabled = true
        Promise.resolve()
            .then(fn)
            .catch(function (err) {
                box.style.visibility = ''
                status(
                    err && err.name === 'NotAllowedError'
                        ? 'Cancelled (or the browser blocked screen capture for this page).'
                        : 'Failed: ' + (err && err.message)
                )
            })
            .then(function () {
                closeCapture()
                busy = false
                els.one.disabled = els.all.disabled = false
            })
    }
    els.one.addEventListener('click', function () {
        run(grabOne)
    })
    els.all.addEventListener('click', function () {
        run(grabAll)
    })

    // ---------- Timeline controls ----------
    var PLAY = '▶︎' // ︎ = plain text, not an emoji
    var PAUSE = '❚❚'
    var tlRaf = 0
    var scrubbing = false
    function fmt2(n) {
        return (Math.round(n * 100) / 100).toFixed(2)
    }
    function tlTick() {
        if (tl) {
            if (!scrubbing) els.scrub.value = tl.time()
            els.tlTime.textContent = fmt2(tl.time()) + ' / ' + fmt2(tl.duration()) + 's'
            els.play.textContent = tl.paused() ? PLAY : PAUSE
        }
        tlRaf = panelWin.requestAnimationFrame(tlTick)
    }
    if (tl) {
        els.scrub.max = tl.duration()
        els.scrub.addEventListener('input', function () {
            scrubbing = true
            tl.pause()
            tl.time(parseFloat(els.scrub.value))
        })
        els.scrub.addEventListener('change', function () {
            scrubbing = false
        })
        els.play.addEventListener('click', function () {
            if (tl.paused()) {
                if (tl.time() >= tl.duration() - 0.01) tl.time(0)
                tl.play()
            } else tl.pause()
        })
        function stepBy(d) {
            tl.pause()
            tl.time(Math.min(tl.duration(), Math.max(0, tl.time() + d)))
        }
        els.back.addEventListener('click', function () {
            stepBy(-0.5)
        })
        els.fwd.addEventListener('click', function () {
            stepBy(0.5)
        })
        function jumpFrame(dir) {
            var ts = frameTimes().map(function (f) {
                return f.t
            })
            var now = tl.time(),
                to = null
            if (dir > 0) {
                for (var i = 0; i < ts.length; i++) if (ts[i] > now + 0.05) { to = ts[i]; break }
                if (to === null) to = ts[0] // wrap to the first frame
            } else {
                for (var j = ts.length - 1; j >= 0; j--) if (ts[j] < now - 0.05) { to = ts[j]; break }
                if (to === null) to = ts[ts.length - 1]
            }
            if (to !== null) {
                tl.pause()
                tl.time(to)
            }
        }
        els.pf.addEventListener('click', function () {
            jumpFrame(-1)
        })
        els.nf.addEventListener('click', function () {
            jumpFrame(1)
        })
        tlTick()
    } else {
        els.tlBox.style.display = 'none'
    }

    function destroy() {
        panelWin.cancelAnimationFrame(tlRaf)
        closeCapture()
        box.remove()
        try {
            delete panelWin.__bannerGrab
        } catch (e) {}
    }
    els.close.addEventListener('click', destroy)
    panelWin.__bannerGrab = { destroy: destroy, _makeZip: makeZip, _crc32: crc32 }

    console.log('BannerGrab ' + VERSION + ' loaded' + (tl ? ' - timeline found' : ' - no timeline: "Grab all" unavailable'))
})()
