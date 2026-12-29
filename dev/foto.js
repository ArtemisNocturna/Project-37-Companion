// Project 37 DEV-companion: foto op volledig scherm (2.0-dev.5)
// Tik op de foto van een auto of circuit. Een liggende foto op een rechtop
// gehouden telefoon wordt een kwartslag gedraaid, zodat hij het scherm vult.
// Draait de telefoon zelf mee, dan staat de foto gewoon rechtop.
"use strict";

const Foto = (() => {
  const LIGGEND = 1.3;          // breder dan dit = een liggende foto
  const MAX_ZOOM = 5;
  const SLEUTEL = "p37_foto_draaien";
  let open = null;              // de foto die nu open staat

  const knopKruis = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const knopDraai = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 2.5v5h-5"/></svg>`;

  const wilDraaien = () => { try { return localStorage.getItem(SLEUTEL) !== "nee"; } catch (e) { return true; } };

  // Past draaien hier? Alleen liggende foto + rechtop aanraakscherm
  function kanDraaien(f) {
    return f.img.naturalWidth > f.img.naturalHeight * LIGGEND
      && f.el.clientHeight > f.el.clientWidth
      && window.matchMedia("(pointer: coarse)").matches;
  }

  function maten(f) {
    const b = f.el.clientWidth, h = f.el.clientHeight;
    const nb = f.img.naturalWidth || 1, nh = f.img.naturalHeight || 1;
    const past = f.gedraaid ? Math.min(b / nh, h / nb) : Math.min(b / nb, h / nh);
    return { b, h, fb: nb * past, fh: nh * past };
  }

  function plaats(f) {
    const { b, h, fb, fh } = maten(f);
    // Niet verder schuiven dan de rand van de foto
    const zb = (f.gedraaid ? fh : fb) * f.zoom, zh = (f.gedraaid ? fb : fh) * f.zoom;
    const rx = Math.max(0, (zb - b) / 2), ry = Math.max(0, (zh - h) / 2);
    f.x = Math.min(rx, Math.max(-rx, f.x));
    f.y = Math.min(ry, Math.max(-ry, f.y));
    f.img.style.width = `${fb}px`;
    f.img.style.height = `${fh}px`;
    f.img.style.transform = `translate(-50%, -50%) translate(${f.x}px, ${f.y}px) rotate(${f.gedraaid ? 90 : 0}deg) scale(${f.zoom})`;
  }

  // Opnieuw passend maken: bij openen, draaien van het scherm of de draaiknop
  function pas(f) {
    if (!f.img.naturalWidth) return;
    const kan = kanDraaien(f);
    f.gedraaid = kan && wilDraaien();
    f.el.classList.toggle("gedraaid", f.gedraaid);
    f.draai.hidden = !kan;
    f.zoom = 1; f.x = 0; f.y = 0;
    plaats(f);
  }

  // Zoomen rond een punt op het scherm (dat punt blijft onder je vinger)
  function zoomNaar(f, zoom, px, py) {
    const nieuw = Math.min(MAX_ZOOM, Math.max(1, zoom));
    const x = px - f.el.clientWidth / 2, y = py - f.el.clientHeight / 2;
    f.x = x - (x - f.x) * nieuw / f.zoom;
    f.y = y - (y - f.y) * nieuw / f.zoom;
    f.zoom = nieuw;
    plaats(f);
  }

  function vloeiend(f, doe) {
    f.img.classList.add("vloeiend");
    doe();
    setTimeout(() => f.img.classList.remove("vloeiend"), 220);
  }

  function gebaren(f) {
    const vingers = new Map();
    let vorige = null, bewogen = false, tikTijd = 0, tikX = 0, tikY = 0, tikWacht = 0;
    f.stop = () => clearTimeout(tikWacht);

    const stand = () => {
      const p = [...vingers.values()];
      const x = p.reduce((s, v) => s + v.x, 0) / p.length, y = p.reduce((s, v) => s + v.y, 0) / p.length;
      return { n: p.length, x, y, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
    };
    f.el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.button > 0) return;
      if (!vingers.size) { bewogen = false; tikX = e.clientX; tikY = e.clientY; }
      vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (vingers.size > 1) bewogen = true;
      try { f.el.setPointerCapture(e.pointerId); } catch (err) { /* vinger is al weg */ }
      vorige = stand();
    });
    f.el.addEventListener("pointermove", (e) => {
      if (!vingers.has(e.pointerId)) return;
      vingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!bewogen && Math.hypot(e.clientX - tikX, e.clientY - tikY) < 10) return;
      bewogen = true;
      const nu = stand();
      f.x += nu.x - vorige.x;
      f.y += nu.y - vorige.y;
      if (nu.d && vorige.d) zoomNaar(f, f.zoom * nu.d / vorige.d, nu.x, nu.y); else plaats(f);
      vorige = nu;
    });
    f.el.addEventListener("pointercancel", (e) => {
      vingers.delete(e.pointerId);
      bewogen = true;
      if (vingers.size) vorige = stand();
    });
    f.el.addEventListener("pointerup", (e) => {
      if (!vingers.delete(e.pointerId)) return;
      if (vingers.size) { vorige = stand(); return; }
      if (bewogen) return;
      const nu = Date.now();
      if (nu - tikTijd < 300) {                    // dubbeltik: in- of uitzoomen
        clearTimeout(tikWacht);
        tikTijd = 0;
        vloeiend(f, () => zoomNaar(f, f.zoom > 1.05 ? 1 : 2.5, e.clientX, e.clientY));
        return;
      }
      tikTijd = nu;
      tikWacht = setTimeout(() => {                // enkele tik
        if (f.zoom > 1.05) vloeiend(f, () => zoomNaar(f, 1, 0, 0)); else sluit();
      }, 300);
    });
    f.el.addEventListener("wheel", (e) => {
      e.preventDefault();
      zoomNaar(f, f.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY);
    }, { passive: false });
    // Niets doorgeven aan de pagina eronder (vegen, klikken)
    for (const soort of ["touchstart", "touchend", "click"]) {
      f.el.addEventListener(soort, (e) => e.stopPropagation(), { passive: true });
    }
  }

  function toon(url, bron) {
    if (open || !url) return;
    const el = document.createElement("div");
    el.className = "fotoscherm";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Foto op volledig scherm");
    el.innerHTML = `<img alt="" draggable="false">
      <button class="fotoknop draai" aria-label="Foto draaien" hidden>${knopDraai}</button>
      <button class="fotoknop dicht" aria-label="Sluiten">${knopKruis}</button>`;
    const f = { el, bron, img: el.querySelector("img"), draai: el.querySelector(".draai"),
      zoom: 1, x: 0, y: 0, gedraaid: false, vol: false, stop: () => {} };
    open = f;
    f.pas = () => pas(f);
    f.img.addEventListener("load", f.pas);
    f.img.src = url;
    // Buiten body: die is op tablets vergroot
    document.documentElement.appendChild(el);
    gebaren(f);
    el.querySelector(".dicht").addEventListener("click", sluit);
    f.draai.addEventListener("click", () => {
      try { localStorage.setItem(SLEUTEL, wilDraaien() ? "nee" : "ja"); } catch (e) { /* alleen nu */ }
      pas(f);
    });
    window.addEventListener("resize", f.pas);
    // Eigen stap in de geschiedenis: de terugknop sluit alleen de foto
    history.pushState({ foto: 1 }, "", location.href);
    // Ook de balken van de telefoon weg (kan niet op een iPhone)
    const vol = el.requestFullscreen && el.requestFullscreen({ navigationUI: "hide" });
    if (vol && vol.then) vol.then(() => { f.vol = true; if (open !== f) uitVol(); }, () => {});
  }

  function uitVol() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  function weg() {
    const f = open;
    if (!f) return;
    open = null;
    f.stop();
    window.removeEventListener("resize", f.pas);
    f.el.remove();
    uitVol();
    if (f.bron && f.bron.isConnected) f.bron.focus({ preventScroll: true });
  }

  function sluit() {
    if (!open) return;
    const stap = history.state && history.state.foto;
    weg();
    if (stap) history.back();
  }

  window.addEventListener("popstate", weg);
  document.addEventListener("fullscreenchange", () => {
    if (open && open.vol && !document.fullscreenElement) sluit();
  });

  async function vanuit(el) {
    toon(await plaatjeURL(el.dataset.img), el);
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".groot[data-img]");
    if (el) vanuit(el);
  });
  document.addEventListener("keydown", (e) => {
    if (open) { if (e.key === "Escape") sluit(); return; }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".groot[data-img]")) {
      e.preventDefault();
      vanuit(e.target);
    }
  });
  return { sluit };
})();
