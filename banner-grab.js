// ============================================
// BannerGrab v1.0.0
// ============================================
// Paste into the browser console (or load as a bookmarklet) while previewing a banner.
// A small "BannerGrab" box appears in the bottom-left of the page.
//
// - "Grab frame": saves the banner exactly as it looks right now, at 1x (the banner's own
//   pixel size), as a JPG (or PNG). The timeline is paused at the moment you click.
// - "Grab all frames": steps through every frame of the banner (each frame's settled moment)
//   and saves them together in ONE .zip, one image per frame.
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
    var VERSION = '1.0.0'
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
        ';width:190px;box-sizing:border-box;padding:6px 8px;border-radius:6px;' +
        'background:rgba(0,0,0,0.88);color:#fff;font:11px/1.35 monospace;text-align:left;'
    var btn =
        'display:block;width:100%;box-sizing:border-box;margin:4px 0;padding:5px 0;cursor:pointer;' +
        'font:12px/1 sans-serif;background:#ddd;color:#111;border:1px solid #888;border-radius:3px;'
    box.innerHTML =
        '<div data-el="head" style="display:flex;justify-content:space-between;cursor:move;touch-action:none;">' +
        '<b>BannerGrab ' +
        VERSION +
        '</b><button data-el="close" title="Close" style="background:none;border:0;color:#fff;cursor:pointer;font:bold 14px/1 sans-serif;padding:0 3px;">×</button></div>' +
        '<button data-el="one" style="' +
        btn +
        '">📷 Grab frame</button>' +
        '<button data-el="all" style="' +
        btn +
        '">🎞 Grab all frames (.zip)</button>' +
        '<label style="display:block;margin:3px 0;">Format ' +
        '<select data-el="fmt" style="font:11px monospace;"><option value="jpg" selected>JPG</option><option value="png">PNG</option></select></label>' +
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
                video: { displaySurface: 'browser' },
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
    function frameToCanvas() {
        var b = bannerEl()
        if (!b) throw new Error('Could not find the banner.')
        var w = Math.round(b.offsetWidth || b.getBoundingClientRect().width)
        var h = Math.round(b.offsetHeight || b.getBoundingClientRect().height)
        if (!video.videoWidth) throw new Error('No picture came from the capture.')
        var c = panelDoc.createElement('canvas')
        c.width = w
        c.height = h
        var g = c.getContext('2d')
        g.fillStyle = '#fff'
        g.fillRect(0, 0, w, h)
        g.imageSmoothingQuality = 'high'
        if (cropped) {
            // Chrome already cropped the stream to the banner: check the shape is right, then scale to 1x
            var ratio = video.videoWidth / video.videoHeight
            if (Math.abs(ratio / (w / h) - 1) > 0.03) throw new Error('The crop does not match the banner (try again).')
            g.drawImage(video, 0, 0, w, h)
        } else {
            var r = bannerRectInTop()
            if (!r) throw new Error('Could not locate the banner in the page.')
            var k = video.videoWidth / panelWin.innerWidth
            g.drawImage(video, r.x * k, r.y * k, r.w * k, r.h * k, 0, 0, w, h)
        }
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
        return 'banner_' + (v ? v + '_' : '') + c.width + 'x' + c.height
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
                        status('Saved ' + name)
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
                    status('Saved ' + zipName + ' (' + files.length + ' frames)')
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

    function destroy() {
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
