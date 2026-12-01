/* ============================================================
   Armador de placas de cobertura — BCR.
   Dos estilos: "curva-filete" (predilecto) y "bloque-azul" (secundario),
   cada uno en 2 o 3 fotos. Cada plantilla es un PNG transparente en los
   espacios de foto que va ENCIMA de las fotos (aporta diseño, logo y filete).
   Render: fondo → fotos (cover, ajustables) → overlay PNG → texto.
   Exporta PNG 1080x1920. Todo client-side.
   ============================================================ */
(function () {
    "use strict";

    var W = 1080, H = 1920;
    var canvas = document.getElementById("canvas");
    var ctx = canvas.getContext("2d");

    // Spec de plantillas (coordenadas en px sobre 1080x1920).
    var TEMPLATES = {
        "curva-filete-2-fotos": {
            color: "#193363",
            overlay: "plantillas/curva-filete-2-fotos-plantilla.png",
            fotos: [
                { x: 0, y: 315, w: 1080, h: 602, tl: 148 },
                { x: 0, y: 927, w: 1080, h: 473, br: 140 }
            ],
            texto: { x: 151, y: 1530, w: 800, size: 38, weight: 500, lineHeight: 54, maxLines: 5 }
        },
        "curva-filete-3-fotos": {
            color: "#193363",
            overlay: "plantillas/curva-filete-3-fotos-plantilla.png",
            fotos: [
                { x: 0, y: 711, w: 1080, h: 405, tl: 150 },
                { x: 0, y: 1127, w: 1080, h: 388 },
                { x: 0, y: 1525, w: 1080, h: 395 }
            ],
            texto: { x: 151, y: 350, w: 800, size: 38, weight: 500, lineHeight: 54, maxLines: 5 }
        },
        "bloque-azul-2-fotos": {
            color: "#003262",
            overlay: "plantillas/bloque-azul-2-fotos-plantilla.png",
            fotos: [
                { x: 0, y: 0, w: 1080, h: 728 },
                { x: 0, y: 1169, w: 1080, h: 751 }
            ],
            texto: { x: 91, y: 836, w: 880, size: 33, weight: 600, lineHeight: 61, maxLines: 4 }
        },
        "bloque-azul-3-fotos": {
            color: "#003262",
            overlay: "plantillas/bloque-azul-3-fotos-plantilla.png",
            fotos: [
                { x: 0, y: 0, w: 1080, h: 450 },
                { x: 0, y: 450, w: 1080, h: 446 },
                { x: 0, y: 896, w: 1080, h: 386 }
            ],
            texto: { x: 95, y: 1402, w: 880, size: 33, weight: 600, lineHeight: 61, maxLines: 4 }
        }
    };

    var state = {
        estilo: "curva-filete",
        fotos: 2,
        text: document.getElementById("txt").value,
        photos: {},   // "N:index" -> {img, scale, ox, oy}  (N = cantidad de fotos)
        sel: null
    };

    function tplKey() { return state.estilo + "-" + state.fotos + "-fotos"; }
    function tpl() { return TEMPLATES[tplKey()]; }
    function frames() { return tpl().fotos; }
    function pkey(i) { return state.fotos + ":" + i; }
    function getPhoto(i) { return state.photos[pkey(i)]; }

    // Overlays cacheados.
    var overlays = {};
    function overlayImg(key) {
        if (overlays[key]) return overlays[key];
        var img = new Image();
        img.onload = function () { render(); };
        img.src = TEMPLATES[key].overlay;
        overlays[key] = img;
        return img;
    }

    // ---------- helpers ----------
    function $(s) { return document.querySelector(s); }
    function toast(m) {
        var t = $("#toast"); t.textContent = m; t.classList.add("show");
        clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 2400);
    }
    function coverScale(img, f) { return Math.max(f.w / img.width, f.h / img.height); }
    function clampOffsets(p, f) {
        var s = coverScale(p.img, f) * p.scale;
        var dw = p.img.width * s, dh = p.img.height * s;
        var mx = Math.max(0, (dw - f.w) / 2), my = Math.max(0, (dh - f.h) / 2);
        p.ox = Math.max(-mx, Math.min(mx, p.ox));
        p.oy = Math.max(-my, Math.min(my, p.oy));
    }

    function ensureFonts() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.all([
            document.fonts.load("500 38px 'IBM Plex Sans'"),
            document.fonts.load("600 33px 'IBM Plex Sans'")
        ]).catch(function () {});
    }

    // ---------- render ----------
    function drawPhoto(i, f, exporting) {
        var p = getPhoto(i);
        ctx.save();
        ctx.beginPath();
        ctx.rect(f.x, f.y, f.w, f.h);   // recorte rectangular; la curva la aporta el overlay
        ctx.clip();
        if (p && p.img) {
            var s = coverScale(p.img, f) * p.scale;
            var dw = p.img.width * s, dh = p.img.height * s;
            var dx = f.x + (f.w - dw) / 2 + p.ox;
            var dy = f.y + (f.h - dh) / 2 + p.oy;
            ctx.drawImage(p.img, dx, dy, dw, dh);
        } else {
            ctx.fillStyle = "rgba(255,255,255,.82)";
            ctx.fillRect(f.x, f.y, f.w, f.h);
            ctx.fillStyle = "rgba(25,51,99,.55)";
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.font = "600 34px 'IBM Plex Sans'";
            ctx.fillText("＋ Agregar foto " + (i + 1), f.x + f.w / 2, f.y + f.h / 2);
        }
        ctx.restore();
    }

    function wrapLines(text, maxW, font, maxLines) {
        ctx.font = font;
        var out = [];
        var paras = (text || "").split(/\n/);
        for (var pi = 0; pi < paras.length; pi++) {
            var words = paras[pi].split(/\s+/), line = "";
            for (var i = 0; i < words.length; i++) {
                var test = line ? line + " " + words[i] : words[i];
                if (ctx.measureText(test).width > maxW && line) { out.push(line); line = words[i]; }
                else line = test;
            }
            out.push(line);
        }
        return out;
    }

    function drawText(t) {
        var txt = (state.text || "").trim();
        if (!txt) return;
        var size = t.size, font, lines;
        // Mantiene el tamaño de la plantilla; si no entra en maxLines, achica un poco.
        for (; size >= 24; size -= 1) {
            font = t.weight + " " + size + "px 'IBM Plex Sans'";
            lines = wrapLines(txt, t.w, font, t.maxLines);
            if (lines.length <= t.maxLines) break;
        }
        if (lines.length > t.maxLines) {
            lines = lines.slice(0, t.maxLines);
            lines[t.maxLines - 1] = lines[t.maxLines - 1].replace(/\s*\S*$/, "") + "…";
        }
        var lh = t.lineHeight * (size / t.size);
        ctx.font = font;
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        for (var i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], t.x, t.y + i * lh);
        }
    }

    function render(exporting) {
        var t = tpl();
        ctx.fillStyle = t.color;
        ctx.fillRect(0, 0, W, H);
        t.fotos.forEach(function (f, i) { drawPhoto(i, f, exporting); });
        var ov = overlayImg(tplKey());
        if (ov.complete && ov.naturalWidth) ctx.drawImage(ov, 0, 0, W, H);
        drawText(t.texto);
        if (!exporting && state.sel != null && t.fotos[state.sel]) {
            var f = t.fotos[state.sel];
            ctx.save();
            ctx.strokeStyle = "#37b0f8"; ctx.lineWidth = 6;
            ctx.strokeRect(f.x + 3, f.y + 3, f.w - 6, f.h - 6);
            ctx.restore();
        }
    }

    // ---------- interacción ----------
    var pointers = {}, dragging = false, lastPt = null, pinch = null;
    function toCanvas(e) {
        var r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
    }
    function frameAt(pt) {
        var fr = frames();
        for (var i = 0; i < fr.length; i++) {
            var f = fr[i];
            if (pt.x >= f.x && pt.x <= f.x + f.w && pt.y >= f.y && pt.y <= f.y + f.h) return i;
        }
        return null;
    }

    canvas.addEventListener("pointerdown", function (e) {
        var pt = toCanvas(e);
        pointers[e.pointerId] = pt;
        var ids = Object.keys(pointers);
        if (ids.length === 1) {
            var i = frameAt(pt);
            if (i === null) return;
            selectFrame(i);
            if (getPhoto(i)) { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} dragging = true; lastPt = pt; }
        } else if (ids.length === 2 && getPhoto(state.sel)) {
            var a = pointers[ids[0]], b = pointers[ids[1]];
            pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), scale: getPhoto(state.sel).scale };
            dragging = false;
        }
    });
    canvas.addEventListener("pointermove", function (e) {
        if (!(e.pointerId in pointers)) return;
        var pt = toCanvas(e);
        pointers[e.pointerId] = pt;
        var ids = Object.keys(pointers);
        if (pinch && ids.length >= 2) {
            var a = pointers[ids[0]], b = pointers[ids[1]];
            var d = Math.hypot(a.x - b.x, a.y - b.y);
            var p = getPhoto(state.sel); if (!p) return;
            p.scale = Math.max(1, Math.min(4, pinch.scale * (d / pinch.d)));
            clampOffsets(p, frames()[state.sel]); $("#zoom").value = p.scale; render();
        } else if (dragging && lastPt) {
            var p2 = getPhoto(state.sel); if (!p2) return;
            p2.ox += (pt.x - lastPt.x); p2.oy += (pt.y - lastPt.y);
            clampOffsets(p2, frames()[state.sel]); lastPt = pt; render();
        }
    });
    function endPointer(e) {
        delete pointers[e.pointerId];
        if (Object.keys(pointers).length < 2) pinch = null;
        if (Object.keys(pointers).length === 0) { dragging = false; lastPt = null; }
    }
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("click", function (e) {
        var i = frameAt(toCanvas(e));
        if (i !== null && !getPhoto(i)) { selectFrame(i); openPicker(i); }
    });

    // ---------- selección / tools ----------
    function selectFrame(i) {
        state.sel = i;
        var p = getPhoto(i);
        $("#no-sel").classList.toggle("hidden", !!p);
        $("#sel-tools").classList.toggle("hidden", !p);
        if (p) $("#zoom").value = p.scale;
        render();
    }

    var pendingFrame = null;
    var fileInput = document.getElementById("file");
    function openPicker(i) { pendingFrame = i; fileInput.value = ""; fileInput.click(); }
    fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file || pendingFrame === null) return;
        var reader = new FileReader();
        reader.onload = function (ev) {
            var img = new Image();
            img.onload = function () {
                state.photos[pkey(pendingFrame)] = { img: img, scale: 1, ox: 0, oy: 0 };
                selectFrame(pendingFrame); render();
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
    $("#zoom").addEventListener("input", function (e) {
        var p = getPhoto(state.sel); if (!p) return;
        p.scale = parseFloat(e.target.value); clampOffsets(p, frames()[state.sel]); render();
    });
    $("#btn-replace").addEventListener("click", function () { if (state.sel != null) openPicker(state.sel); });
    $("#btn-remove").addEventListener("click", function () {
        if (state.sel == null) return;
        delete state.photos[pkey(state.sel)]; selectFrame(state.sel);
    });

    // ---------- selectores estilo / fotos ----------
    function resetSel() {
        state.sel = null;
        $("#no-sel").classList.remove("hidden"); $("#sel-tools").classList.add("hidden");
    }
    document.getElementById("estilo-seg").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-estilo]"); if (!b) return;
        this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        state.estilo = b.getAttribute("data-estilo");
        resetSel(); overlayImg(tplKey()); render();
    });
    document.getElementById("fotos-seg").addEventListener("click", function (e) {
        var b = e.target.closest("button[data-fotos]"); if (!b) return;
        this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        state.fotos = +b.getAttribute("data-fotos");
        resetSel(); overlayImg(tplKey()); render();
    });
    document.getElementById("txt").addEventListener("input", function (e) { state.text = e.target.value; render(); });

    // ---------- descarga ----------
    function doDownload() {
        var faltan = frames().some(function (f, i) { return !getPhoto(i); });
        ensureFonts().then(function () {
            var selBak = state.sel; state.sel = null;
            render(true);
            state.sel = selBak;
            canvas.toBlob(function (blob) {
                render();
                if (!blob) { toast("No se pudo generar la imagen."); return; }
                var url = URL.createObjectURL(blob);
                $("#dl-img").src = url; $("#dl-link").href = url;
                $("#dl-modal").classList.remove("hidden");
                if (faltan) toast("Ojo: hay recuadros sin foto.");
            }, "image/png");
        });
    }
    document.getElementById("btn-download").addEventListener("click", doDownload);
    $("#dl-close").addEventListener("click", function () { $("#dl-modal").classList.add("hidden"); });

    // ---------- init ----------
    overlayImg(tplKey());
    ensureFonts().then(render);
    render();
})();
