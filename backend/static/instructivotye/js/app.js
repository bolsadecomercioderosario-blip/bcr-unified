/* Lógica del micrositio. Los contenidos están en js/data/tareas.js — acá no hace falta tocar nada para actualizarlos. */
(function () {
  "use strict";
  var TAREAS = window.TAREAS || [], CATEGORIAS = window.CATEGORIAS || [];
  var $ = function (id) { return document.getElementById(id); };
  var filtro = "todas";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function disponible(t) { return !!(t.videoUrl || t.pdfUrl || (t.pasos && t.pasos.length)); }
  function nombreCategoria(id) {
    for (var i = 0; i < CATEGORIAS.length; i++) if (CATEGORIAS[i].id === id) return CATEGORIAS[i].nombre;
    return "";
  }
  function detalle(t) {
    var p = [];
    if (t.videoUrl) p.push("Video");
    if (t.pdfUrl) p.push("PDF");
    if (t.pasos && t.pasos.length) p.push("Guía de " + t.pasos.length + " pasos");
    return p.join(" · ");
  }

  /* ---------- Inicio ---------- */
  function pintarFiltros() {
    var items = [{ id: "todas", nombre: "Todas" }].concat(CATEGORIAS);
    $("filtros").innerHTML = items.map(function (c) {
      return '<button type="button" data-f="' + esc(c.id) + '" aria-pressed="' + (c.id === filtro) + '">' + esc(c.nombre) + "</button>";
    }).join("");
  }
  function pintarLista() {
    var html = "";
    CATEGORIAS.forEach(function (c) {
      if (filtro !== "todas" && filtro !== c.id) return;
      var filas = "";
      TAREAS.forEach(function (t, i) {
        if (t.categoria !== c.id) return;
        var ok = disponible(t);
        var dentro = '<span class="n">' + (i + 1) + '</span><span class="t"><b>' + esc(t.titulo) + "</b><small>" +
          esc(ok ? detalle(t) : t.descripcion) + '</small></span><span class="chip ' + (ok ? "ok" : "wait") + '">' +
          (ok ? "Disponible" : "En preparación") + "</span>";
        filas += "<li>" + (ok ? '<a class="task" href="#' + esc(t.id) + '">' + dentro + "</a>" : '<div class="task">' + dentro + "</div>") + "</li>";
      });
      if (filas) html += '<section class="group"><h2>' + esc(c.nombre) + '</h2><ul class="tasks">' + filas + "</ul></section>";
    });
    $("lista").innerHTML = html;
    var n = TAREAS.filter(disponible).length;
    $("count").textContent = n + " de " + TAREAS.length + " tareas disponibles";
  }

  /* ---------- Video: .mp4 directo (Cloudinary) en <video>, Google Drive o YouTube en iframe, u otro link ---------- */
  function idYouTube(url) {
    var m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : "";
  }
  function idDrive(url) {
    var m = String(url).match(/drive\.google\.com\/(?:file\/d\/|open\?(?:.*&)?id=|uc\?(?:.*&)?id=)([\w-]{20,})/);
    return m ? m[1] : "";
  }
  function bloqueVideo(t) {
    if (!t.videoUrl) return '<p class="notice">El video de esta tarea está en preparación.</p>';
    var gd = idDrive(t.videoUrl);
    if (gd) return '<div class="video"><iframe src="https://drive.google.com/file/d/' + gd + '/preview" title="' + esc(t.titulo) +
      '" loading="lazy" allow="autoplay; fullscreen" allowfullscreen></iframe></div>';
    var yt = idYouTube(t.videoUrl);
    if (yt) return '<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/' + yt + '?rel=0" title="' + esc(t.titulo) +
      '" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>';
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(t.videoUrl)) return '<div class="video"><video controls playsinline preload="metadata" src="' + esc(t.videoUrl) + '"></video></div>';
    return '<div class="actions"><a class="btn" href="' + esc(t.videoUrl) + '" target="_blank" rel="noopener">Ver el video</a></div>';
  }

  /* ---------- Página de tarea ---------- */
  function pintarTarea(t) {
    var html = '<a class="back" href="#inicio">← Todas las tareas</a>' +
      '<header class="task-h"><div class="eyebrow">' + esc(nombreCategoria(t.categoria)) + "</div><h1>" + esc(t.titulo) + "</h1><p>" + esc(t.descripcion) + "</p></header>" +
      bloqueVideo(t);
    if (t.pdfUrl) html += '<div class="actions"><a class="btn alt" href="' + esc(t.pdfUrl) + '" target="_blank" rel="noopener">Abrir la guía en PDF</a></div>';
    if (t.pasos && t.pasos.length) {
      html += '<section class="guide"><h2>Guía paso a paso</h2><ol class="steps">' + t.pasos.map(function (p, i) {
        return '<li class="step"><div><span class="k">' + (i + 1) + "</span><h3>" + esc(p.titulo) + "</h3><p>" + esc(p.texto) + "</p></div>" +
          (p.img ? '<img src="' + esc(p.img) + '" alt="Pantalla ilustrativa del paso ' + (i + 1) + ": " + esc(p.titulo) + '" loading="lazy">' : "") + "</li>";
      }).join("") + '</ol><p class="foot">Las pantallas son ilustrativas y los datos, ficticios.</p></section>';
    }
    $("vista-tarea").innerHTML = html;
  }

  /* ---------- Navegación por #id (funciona en cualquier subruta y abriendo el archivo directo) ---------- */
  function navegar() {
    var id = decodeURIComponent((location.hash || "").slice(1)), t = null;
    for (var i = 0; i < TAREAS.length; i++) if (TAREAS[i].id === id && disponible(TAREAS[i])) t = TAREAS[i];
    $("vista-inicio").hidden = !!t;
    $("vista-tarea").hidden = !t;
    if (t) { pintarTarea(t); document.title = t.titulo + " · Instructivos T&E Express"; }
    else { $("vista-tarea").innerHTML = ""; document.title = "Instructivos T&E Express"; }
    window.scrollTo(0, 0);
  }

  $("filtros").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-f]");
    if (!b) return;
    filtro = b.getAttribute("data-f");
    pintarFiltros(); pintarLista();
  });
  window.addEventListener("hashchange", navegar);
  pintarFiltros(); pintarLista(); navegar();
})();
