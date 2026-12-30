/* ============================================================
   PROJECT 37 COMPANION
   ============================================================
   Leest de zip van "Exporteer voor mobiel" (Project 37 op de pc)
   en laat je games, auto's, circuits en leaderboards zien.
   Alleen bekijken: er wordt niets aangepast.

   Alles blijft op dit apparaat (IndexedDB in de browser).
   ============================================================ */
"use strict";

const COMPANION_VERSIE = "2.0-dev.9";
// De dev-companion staat in de map /dev/ van dezelfde site. Hij gebruikt
// dezelfde code, maar eigen opslag, zodat dev-data en echte data nooit
// door elkaar lopen. Bij een release gaat de dev-code naar de hoofdmap.
const DEV = /\/dev\//.test(location.pathname);
const FORMAAT = "project37-mobiel";
// Versie 2 (pc-app 1.1o): garage-systeem (game.garage_stap, auto.garage)
const HOOGSTE_VERSIE = 2;

// Velden in het infovenster van een auto (zelfde als de pc-app)
const AUTO_INFO = [
  ["merk", "Merk"],
  ["vermogen", "Vermogen"],
  ["koppel", "Koppel"],
  ["gewicht", "Gewicht"],
  ["motor", "Motor"],
  ["aandrijving", "Aandrijving"],
  ["versnellingen", "Versnellingen"],
  ["versnellingsbak", "Type versnellingsbak"],
  ["stuur", "Stuur"],
];
const KM_PER_MIJL = 1.609344;
// Volgorde van de leaderboards: "recent" = laatst bijgewerkt bovenaan, "az" = op naam
const LB_VOLGORDE = "recent";

// ------------------------------------------------------------
// Kleine hulpjes
// ------------------------------------------------------------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (v) => String(v ?? "").trim().toLocaleLowerCase("nl");
const tekst = (v) => (v === null || v === undefined ? "" : String(v).trim());
const bezit = (item) => item.in_bezit !== false;

// Garage: "niet" (niet in bezit), "gekocht" (nog niet in je garage) of
// "garage". Oude exports (versie 1) hebben alleen in_bezit: Ja = In garage.
// Zonder garage-stap telt Gekocht als In garage (zoals op de pc).
function garageStand(g, a) {
  let s = ["niet", "gekocht", "garage"].includes(a.garage) ? a.garage : (bezit(a) ? "garage" : "niet");
  if (s === "gekocht" && !g.garage_stap) s = "garage";
  return s;
}
function garageTekst(g, s) {
  if (s === "gekocht") return "Gekocht";
  if (s === "garage") return g.garage_stap ? "In garage" : "In bezit";
  return "Niet in bezit";
}
const meervoud = (n, een, veel) => `${n} ${n === 1 ? een : veel}`;

function datumTekst(iso, metTijd = true) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  const p = (n) => String(n).padStart(2, "0");
  const dag = `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
  return metTijd ? `${dag}  ${p(d.getHours())}:${p(d.getMinutes())}` : dag;
}

function lengteTekst(km) {
  if (km === null || km === undefined || km === "") return "";
  const n = parseFloat(String(km).replace(",", "."));
  if (isNaN(n)) return String(km);
  return n.toFixed(3).replace(".", ",") + " km";
}

function tijdTekst(ms) {
  ms = Math.round(ms);
  const u = Math.floor(ms / 3600000); ms -= u * 3600000;
  const m = Math.floor(ms / 60000); ms -= m * 60000;
  const s = Math.floor(ms / 1000); const mil = ms - s * 1000;
  const p2 = (n) => String(n).padStart(2, "0");
  const p3 = String(mil).padStart(3, "0");
  return u ? `${u}:${p2(m)}:${p2(s)}.${p3}` : `${m}:${p2(s)}.${p3}`;
}

function verschilTekst(ms) {
  return ms >= 60000 ? "+" + tijdTekst(ms) : "+" + (ms / 1000).toFixed(3);
}

function circuitTitel(naam, layout) {
  return layout ? `${naam} – ${layout}` : (naam || "");
}

const ICOON = {
  terug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 5h16l-6 7.5V19l-4-2v-4.5z"/></svg>',
  laden: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 19h14"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/></svg>',
  pijl: '<svg class="pijl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  // Garage-icoon (zelfde als de pc): leeg en gestippeld / deur dicht /
  // In garage = alleen dak en muren met een grote dichte auto erin
  garage: (s, titel = "") => `<svg class="garage g-${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"${titel ? ` role="img" aria-label="${titel}"` : ' aria-hidden="true"'}>${titel ? `<title>${titel}</title>` : ""}${
    s === "garage"
      ? '<path stroke-width="1.8" d="M2.5 10.5L12 3.8l9.5 6.7M4.5 9.3v11.2M19.5 9.3v11.2"/>' +
        '<path stroke="none" fill="currentColor" fill-rule="evenodd" d="M8.86 12.69L9.98 9.59L14.02 9.59L15.14 12.69L15.72 12.69L16.82 13.15L17.27 14.24L17.27 16.73L16.82 17.82L16.65 17.89L16.65 20.6L14.17 20.6L14.17 18.27L9.83 18.27L9.83 20.6L7.35 20.6L7.35 17.89L7.18 17.82L6.73 16.73L6.73 14.24L7.18 13.15L8.28 12.69L8.86 12.69M10.37 15.33L10.03 16.15L9.21 16.49L8.39 16.15L8.05 15.33L8.39 14.51L9.21 14.17L10.03 14.51L10.37 15.33M15.95 15.33L15.61 16.15L14.79 16.49L13.97 16.15L13.63 15.33L13.97 14.51L14.79 14.17L15.61 14.51L15.95 15.33"/>'
      : '<path d="M2.5 10.5L12 3.8l9.5 6.7M4.5 9.3v11.2M19.5 9.3v11.2M7.5 20.5V12h9v8.5"/>'}${
    s === "gekocht" ? '<path d="M7.5 14.8h9M7.5 17.6h9M7.5 20.5h9"/>' : ""}</svg>`,
  hart: '<svg class="hart" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z"/></svg>',
  auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2 15.5l2-.5 3-3.5h7l4 3.5 4 .8V17H2z"/><circle cx="6.5" cy="17" r="2"/><circle cx="17.5" cy="17" r="2"/></svg>',
  circuit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M5 18c-2-2-1-6 1-8s3-5 6-5 4 2 6 2 3 2 2 4-4 2-4 4 3 3 1 5-5 0-7-1-3 1-5-1z"/></svg>',
  beker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.5 4.5 3.5 4.5M17 6h3c0 3-1.5 4.5-3.5 4.5M12 14v4M8 20h8"/></svg>',
};


// Ferrari F2004 van opzij, als neon-lijntekening (zelfde als de
// randomizer-knop in de pc-app). Voor games zonder cover.
const F2004_ROMP = "100,903 282,903 284,1000 330,990 420,962 480,945 600,905 700,872 760,855 765,822 842,820 848,850 855,935 900,955 990,998 1100,1003 1400,1010 1640,1028 1760,1060 1850,1100 1893,1132 1875,1150 1875,1206 1640,1206 1400,1208 450,1206 205,1210 145,1210 145,1100 100,1095";
function f2004SVG() {
  const romp = `<polygon points="${F2004_ROMP}"/><circle cx="945" cy="962" r="45"/>`;
  const wielen = `<circle cx="328" cy="1108" r="124"/><circle cx="1520" cy="1110" r="125"/>`;
  return `<svg class="f2004" viewBox="60 780 1873 470" aria-hidden="true">
    <g class="gloed" fill="none">${romp}${wielen}</g>
    <g class="lijn-dubbel">${romp}</g>
    <g class="lijn" fill="none">${wielen}</g>
  </svg>`;
}

// Circuit Zandvoort als neon-lijntekening (zelfde als de circuit-randomizer
// in de pc-app, met het rechte stuk onderaan)
const ZANDVOORT = "502,965 164,966 40,964 24,959 11,948 3,933 0,918 4,901 11,887 23,876 39,870 75,870 182,870 230,864 277,850 318,830 337,827 352,832 375,844 391,861 436,907 452,917 470,914 484,908 496,897 502,882 502,866 493,846 419,758 390,715 372,675 360,638 352,602 349,574 341,531 329,494 313,470 292,442 257,413 210,381 184,357 165,333 147,300 136,272 95,154 90,125 92,96 100,72 111,54 125,36 144,21 165,10 188,3 213,0 242,4 336,27 377,33 490,37 506,55 520,80 530,106 537,137 539,172 537,212 527,254 513,283 501,292 486,295 462,290 444,277 423,255 397,213 368,174 337,141 313,126 291,125 270,132 253,148 243,174 244,192 269,282 305,367 353,453 405,522 439,563 480,608 523,649 564,680 577,692 579,704 569,720 554,739 550,757 558,776 574,791 591,796 607,794 635,778 858,636 874,629 892,627 909,628 920,631 940,644 952,661 986,739 992,756 998,781 1000,808 999,832 989,868 973,894 958,914 935,934 913,947 873,960 843,964 519,965 502,965";
function zandvoortSVG() {
  return `<svg class="zandvoort" viewBox="-60 -60 1120 1086" aria-hidden="true">
    <polygon class="gloed" points="${ZANDVOORT}"/><polygon class="lijn" points="${ZANDVOORT}"/></svg>`;
}

// ------------------------------------------------------------
// Schalen op grote schermen (tablets): alles groeit mee met de breedte
// ------------------------------------------------------------
function schaal() {
  const w = window.innerWidth;
  const z = w >= 900 ? Math.min(1.6, Math.max(1, w / 1380)) : 1;
  document.body.style.zoom = z === 1 ? "" : String(z);
  document.documentElement.style.setProperty("--z", String(z));
  // Beschikbare hoogte in "app-pixels" (na het vergroten)
  document.documentElement.style.setProperty("--hoogte", `${Math.round(window.innerHeight / z)}px`);
}

// ------------------------------------------------------------
// Opslag op het apparaat (IndexedDB)
// ------------------------------------------------------------
const Opslag = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((ok, fout) => {
      const req = indexedDB.open(DEV ? "project37-dev" : "project37", 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("kv");
        req.result.createObjectStore("plaatjes");
      };
      req.onsuccess = () => { this.db = req.result; ok(this.db); };
      req.onerror = () => fout(req.error);
    });
  },
  async get(store, key) {
    const db = await this.open();
    return new Promise((ok, fout) => {
      const req = db.transaction(store).objectStore(store).get(key);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => fout(req.error);
    });
  },
  // Alles in één keer vervangen: de oude export blijft staan tot de
  // nieuwe helemaal binnen is.
  async vervang(data, plaatjes) {
    const db = await this.open();
    return new Promise((ok, fout) => {
      const tx = db.transaction(["kv", "plaatjes"], "readwrite");
      const ps = tx.objectStore("plaatjes");
      ps.clear();
      for (const [pad, blob] of plaatjes) ps.put(blob, pad);
      tx.objectStore("kv").put(data, "data");
      tx.oncomplete = () => ok();
      tx.onerror = () => fout(tx.error);
      tx.onabort = () => fout(tx.error || new Error("Opslaan afgebroken"));
    });
  },
};

const plaatjeCache = new Map();
async function plaatjeURL(pad) {
  if (!pad) return null;
  if (plaatjeCache.has(pad)) return plaatjeCache.get(pad);
  const blob = await Opslag.get("plaatjes", pad).catch(() => null);
  const url = blob ? URL.createObjectURL(blob) : null;
  plaatjeCache.set(pad, url);
  return url;
}

// Plaatjes pas laden als ze in beeld komen
const kijker = "IntersectionObserver" in window
  ? new IntersectionObserver((items) => {
      for (const it of items) {
        if (!it.isIntersecting) continue;
        kijker.unobserve(it.target);
        vulPlaatje(it.target);
      }
    }, { rootMargin: "400px" })
  : null;

async function vulPlaatje(el) {
  const url = await plaatjeURL(el.dataset.img);
  if (!url || !el.isConnected) return;
  const img = new Image();
  img.alt = "";
  img.decoding = "async";
  img.src = url;
  el.replaceChildren(img);
}

function activeerPlaatjes(root) {
  root.querySelectorAll("[data-img]").forEach((el) => {
    if (kijker) kijker.observe(el); else vulPlaatje(el);
  });
}

// ------------------------------------------------------------
// Toestand
// ------------------------------------------------------------
const staat = {
  data: null,       // de export
  filters: {},      // per game + tabblad
  scroll: {},       // scrollpositie per lijst
};

function game(id) {
  return staat.data?.games.find((g) => String(g.id) === String(id));
}

function zetThema(thema) {
  const r = document.documentElement.style;
  const map = {
    accent: "--accent", accent_licht: "--accent-licht", achtergrond: "--achtergrond",
    paneel: "--paneel", tekst: "--tekst", tekst_zacht: "--tekst-zacht", fout: "--fout",
  };
  for (const [k, v] of Object.entries(map)) {
    if (thema && /^#[0-9a-f]{6}$/i.test(thema[k] || "")) r.setProperty(v, thema[k]);
  }
  const gloed = thema && (thema.gloed || thema.accent);
  if (gloed && /^#[0-9a-f]{6}$/i.test(gloed)) r.setProperty("--gloed", gloed);
  const kleur = (thema && thema.achtergrond) || "#030206";
  $('meta[name="theme-color"]').setAttribute("content", kleur);
  zetVlag(thema);
  zetRanden(thema);
}

// Extra gegevens die de schermen vaak nodig hebben, één keer uitrekenen
function bereidVoor(data) {
  // Crossovers (pc-app 1.2aa): elk als een eigen "game" achteraan
  data.games = data.games || [];
  for (const x of Array.isArray(data.crossovers) ? data.crossovers : []) {
    if (!x || !x.id || data.games.some((g) => String(g.id) === String(x.id))) continue;
    x._crossover = (x.crossover && Array.isArray(x.crossover.games)) ? x.crossover.games : [];
    data.games.push(x);
  }
  for (const g of data.games) {
    g.autos = g.autos || [];
    g.circuits = g.circuits || [];
    g.leaderboards = g.leaderboards || [];
    g._autoOpId = new Map(g.autos.map((a) => [String(a.id), a]));
    g._autoOpNaam = new Map();
    for (const a of g.autos) if (!g._autoOpNaam.has(norm(a.naam))) g._autoOpNaam.set(norm(a.naam), a);
    g._circuitOpId = new Map(g.circuits.map((c) => [String(c.id), c]));
    g._lbOpId = new Map(g.leaderboards.map((lb) => [String(lb.id), lb]));
    // Altijd netjes op volgorde, ook als nieuwe auto's achteraan zijn toegevoegd
    const abc = (a, b) => a.localeCompare(b, "nl", { numeric: true, sensitivity: "base" });
    g.autos.sort((a, b) => abc(tekst(a.naam), tekst(b.naam)));
    g.circuits.sort((a, b) => abc(circuitTitel(a.circuit, a.layout), circuitTitel(b.circuit, b.layout)));
    for (const a of g.autos) {
      a._zoek = norm([a.naam, a.merk, a.klasse, a.categorie, a.jaartal].join(" "));
      a._garage = garageStand(g, a);
    }
    for (const c of g.circuits) c._garage = bezit(c) ? "garage" : "niet";
    for (const c of g.circuits) c._zoek = norm([c.circuit, c.layout, c.land, c.categorie].join(" "));
    for (const lb of g.leaderboards) {
      lb.tijden = lb.tijden || [];
      // Laatst bijgewerkt: de datum van het leaderboard of de nieuwste tijd
      lb._laatst = [lb.last_update, ...lb.tijden.map((t) => t.datum)]
        .filter(Boolean).map((d) => Date.parse(d) || 0).reduce((a, b) => Math.max(a, b), 0);
      lb._zoek = norm([lb.naam, lb.circuit, lb.layout, (lb.categories || []).join(" ")].join(" "));
    }
  }
  // Plaatjes van een crossover komen uit de echte games
  for (const g of data.games.filter((x) => x._crossover)) {
    const echt = (gid) => data.games.find((x) => String(x.id) === String(gid) && !x._crossover);
    for (const a of g.autos) {
      if (a.plaatje) continue;
      const bronnen = [a.bron, ...(Array.isArray(a.crossover_autos) ? a.crossover_autos : [])];
      for (const b of bronnen) {
        const p = Array.isArray(b) ? echt(b[0])?._autoOpId.get(String(b[1]))?.plaatje : null;
        if (p) { a.plaatje = p; break; }
      }
    }
    for (const c of g.circuits) {
      if (!c.plaatje && Array.isArray(c.bron)) c.plaatje = echt(c.bron[0])?._circuitOpId.get(String(c.bron[1]))?.plaatje || null;
    }
    g._kort = new Map(g._crossover.map((x) => [String(x.game_id), x.kort || x.naam || ""]));
  }
  return data;
}

// Crossover: de labeltjes (AC, AMS2) en in welke game een tijd gereden is
function crossLabels(g) {
  return (g._crossover || []).map((x, i) => `<span class="xlabel x${i % 6}">${esc(x.kort || x.naam)}</span>`).join("");
}
function crossGame(g, t) {
  if (!g._crossover) return "";
  return g._kort.get(String(t.game_id)) || (g._crossover[0] && g._crossover[0].kort) || "";
}

// ------------------------------------------------------------
// Export inlezen
// ------------------------------------------------------------
async function leesExport(bestand) {
  const bezig = toonBezig("Gegevens inlezen…");
  try {
    const zip = await JSZip.loadAsync(bestand);
    const json = zip.file("project37_mobiel.json");
    if (!json) throw new Error("Dit is geen export voor de mobiele app. Maak hem in Project 37 met Instellingen > Gegevens > Exporteer voor mobiel.");
    const data = JSON.parse(await json.async("string"));
    if (data.formaat !== FORMAAT) throw new Error("Dit bestand komt niet uit 'Exporteer voor mobiel'.");
    if (data.dev && !DEV) {
      throw new Error("Deze export komt uit de dev build van Project 37. Lees hem in de dev-companion in (adres eindigt op /dev/), dan blijft je echte app schoon.");
    }
    if ((data.versie || 0) > HOOGSTE_VERSIE) {
      throw new Error("Deze export is gemaakt met een nieuwere Project 37. Ververs de companion (even online openen) en probeer het opnieuw.");
    }
    const paden = [];
    zip.forEach((pad, f) => { if (!f.dir && pad.startsWith("plaatjes/")) paden.push(pad); });
    const plaatjes = [];
    let klaar = 0;
    for (const pad of paden) {
      const type = pad.endsWith(".png") ? "image/png" : "image/jpeg";
      const buf = await zip.file(pad).async("arraybuffer");
      plaatjes.push([pad, new Blob([buf], { type })]);
      klaar += 1;
      if (klaar % 20 === 0 || klaar === paden.length) bezig.stap(`Plaatjes: ${klaar} van ${paden.length}`, klaar / Math.max(1, paden.length));
    }
    bezig.stap("Opslaan op dit apparaat…", 1);
    data.geladen = new Date().toISOString();
    await Opslag.vervang(data, plaatjes);
    for (const url of plaatjeCache.values()) if (url) URL.revokeObjectURL(url);
    plaatjeCache.clear();
    staat.data = bereidVoor(data);
    staat.filters = {};
    staat.scroll = {};
    zetThema(data.thema);
    zetAchtergrond(data);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    bezig.weg();
    melding(`Gegevens van ${datumTekst(data.gemaakt)} geladen`);
    if (location.hash && location.hash !== "#/") location.hash = "#/"; else teken();
  } catch (err) {
    bezig.weg();
    console.error(err);
    const uitleg = err && err.message && !/zip|end of central/i.test(err.message)
      ? err.message
      : "Dit bestand kon niet gelezen worden. Kies de zip die Project 37 heeft gemaakt.";
    melding(uitleg, true);
  }
}

function kiesExport() {
  const input = $("#file");
  input.value = "";
  input.click();
}

// ------------------------------------------------------------
// Meldingen en bezig-scherm
// ------------------------------------------------------------
let meldingTimer = null;
function melding(t, fout = false) {
  const el = $("#toast");
  el.textContent = t;
  el.classList.toggle("fout", fout);
  el.classList.add("zichtbaar");
  clearTimeout(meldingTimer);
  meldingTimer = setTimeout(() => el.classList.remove("zichtbaar"), fout ? 6000 : 3000);
}

function toonBezig(t) {
  const el = document.createElement("div");
  el.className = "bezig";
  el.innerHTML = `<div class="doos"><div class="titel" style="font-size:18px">PROJECT 37</div>
    <p class="subkop" style="margin-top:12px">${esc(t)}</p><div class="balk"><i></i></div></div>`;
  document.body.append(el);
  return {
    stap(t2, deel) { $(".subkop", el).textContent = t2; $(".balk i", el).style.width = `${Math.round(deel * 100)}%`; },
    weg() { el.remove(); },
  };
}

// ------------------------------------------------------------
// Routes:  #/                       games
//          #/g/<game>/<tab>          lijst (autos, circuits, lbs)
//          #/g/<game>/<tab>/<id>     met iets geopend
// ------------------------------------------------------------
function route() {
  const delen = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  if (delen[0] === "g" && delen[1]) {
    const tab = ["autos", "circuits", "lbs", "stats"].includes(delen[2]) ? delen[2] : "autos";
    const id = tab === "stats" ? null : delen[3] || null;
    return { scherm: "game", game: delen[1], tab, id, stats: !!id && tab === "lbs" && delen[4] === "stats" };
  }
  if (delen[0] === "controle") return { scherm: "controle" };
  if (delen[0] === "crossovers") return { scherm: "crossovers" };
  if (delen[0] === "lbs") return { scherm: "alle-lbs" };
  if (delen[0] === "games") return { scherm: "games" };
  if (delen[0] === "trofeeen") return { scherm: "trofeeen" };
  if (delen[0] === "uitdagingen") return { scherm: "uitdagingen" };
  const c = carriereRoute(delen);       // carriere.js (1.2-dev.5)
  if (c) return c;
  const k = kampRoute(delen);           // kampioenschap.js (1.2-dev.6)
  if (k) return k;
  if (delen[0] === "jaar" && delen[1]) return { scherm: "jaar", jaar: Number(delen[1]), game: delen[2] || null };
  return { scherm: "home" };
}
const pad = (...d) => "#/" + d.map((x) => encodeURIComponent(String(x))).join("/");
const breed = () => window.matchMedia("(min-width: 900px)").matches;

function ga(hash, vervangen = false) {
  if (vervangen) { history.replaceState(null, "", hash); teken(); }
  else location.hash = hash;
}

// ------------------------------------------------------------
// Tekenen
// ------------------------------------------------------------
const app = $("#app");

function teken() {
  requestAnimationFrame(zetMaten);
  const r = route();
  document.body.style.overflow = "";
  if (r.scherm === "controle") return tekenControle();
  if (!staat.data) return tekenWelkom();
  const getekend = staat.getekend;
  staat.getekend = null;
  if (r.scherm === "jaar") return tekenJaar(r);
  if (r.scherm === "crossovers") return tekenCrossovers();
  if (r.scherm === "alle-lbs") return tekenAlleLbs();
  if (r.scherm === "games") return tekenGames();
  if (r.scherm === "trofeeen") return tekenTrofeeen(r);
  if (r.scherm === "uitdagingen") return tekenUitdagingen();
  if (r.scherm === "carrieres") return tekenCarrieres();
  if (r.scherm === "carriere") return tekenCarriere(r);
  if (r.scherm === "kampen") return tekenKampen();
  if (r.scherm === "kamp") return tekenKamp(r);
  if (r.scherm === "game" && game(r.game)) {
    if (r.stats) return tekenLbStats(r);
    // Tablet, zelfde lijst, ander item: alleen de rechterkant vervangen,
    // dan blijft de lijst links precies staan waar hij stond
    if (r.id && breed() && getekend === `${r.game}|${r.tab}` && $(".werk .detailkant")) return tekenAlleenDetail(game(r.game), r);
    return tekenGame(r);
  }
  return tekenHome();
}

// ------------------------------------------------------------
// Tabbladen: weg bij naar beneden scrollen, terug bij een klein
// stukje omhoog
// ------------------------------------------------------------
function zetMaten() {
  const kopEl = $(".kop"), tabs = $(".tabs");
  const r = document.documentElement.style;
  if (kopEl) r.setProperty("--kop-h", `${kopEl.offsetHeight}px`);
  if (tabs) r.setProperty("--tabs-h", `${tabs.offsetHeight}px`);
}
function toonTabs(zichtbaar) {
  document.body.classList.toggle("tabs-weg", !zichtbaar);
}
let vorigeY = window.scrollY;
window.addEventListener("scroll", () => {
  const y = window.scrollY, d = y - vorigeY;
  vorigeY = y;
  if (!$(".tabs")) return;
  if (y < 80) toonTabs(true);
  else if (d > 6) toonTabs(false);
  else if (d < -6) toonTabs(true);
}, { passive: true });

function kop(titel, sub, links = "", rechts = "") {
  return `<header class="kop">
    ${DEV ? `<div class="dev-balk">DEV BUILD · niet je echte app</div>` : ""}
    <div>${links}</div>
    <div><h1 class="titel">${esc(titel)}</h1>${sub ? `<p class="subkop">${esc(sub)}</p>` : ""}</div>
    <div>${rechts}</div>
  </header>`;
}

function tekenWelkom() {
  app.innerHTML = `${kop("Project 37", "Companion")}
  <main><div class="welkom">
    <img src="icons/icon-512.png" alt="">
    <p>Hier bekijk je je auto's, circuits en leaderboards van Project 37, ook zonder internet.</p>
    <ol>
      <li>Open Project 37 op je pc.</li>
      <li>Ga naar <b>Instellingen › Gegevens › Exporteer voor mobiel</b> en zet de zip bijvoorbeeld in Google Drive.</li>
      <li>Tik hieronder op <b>Gegevens laden</b> en kies die zip.</li>
    </ol>
    <p style="margin-top:22px"><button class="knop neon" data-actie="laden">${ICOON.laden} Gegevens laden</button></p>
    ${installKnop()}
    <p class="voet">Je gegevens blijven op dit apparaat en gaan nergens naartoe.<br>Companion ${COMPANION_VERSIE}${DEV ? " DEV" : ""} · <a class="link" href="#/controle">Installatie controleren</a></p>
  </div></main>`;
}

// Per apparaat onthouden (los van de pc-app)
function bewaard(key, standaard) {
  try { const v = localStorage.getItem((DEV ? "dev_" : "") + key); return v === null ? standaard : JSON.parse(v); }
  catch (e) { return standaard; }
}
function bewaar(key, waarde) {
  try { localStorage.setItem((DEV ? "dev_" : "") + key, JSON.stringify(waarde)); } catch (e) { /* geen opslag: niet erg */ }
}
function onthoudGame(id) {
  const lijst = bewaard("p37_recent", []).filter((x) => x !== String(id));
  lijst.unshift(String(id));
  bewaar("p37_recent", lijst.slice(0, 50));
}
function gesorteerdeGames(games) {
  const lijst = [...games];
  if (bewaard("p37_volgorde", "recent") === "az") {
    return lijst.sort((a, b) => (a.naam || "").localeCompare(b.naam || "", "nl", { numeric: true }));
  }
  const recent = bewaard("p37_recent", []);
  const plek = (g) => { const i = recent.indexOf(String(g.id)); return i < 0 ? 1e6 : i; };
  return lijst.sort((a, b) => plek(a) - plek(b));   // nooit geopend: volgorde van de export
}

// Mini-cover van een game (chipje, net als op de pc). Crossover: ⇄.
function gameChip(g) {
  if (g._crossover) return `<span class="gchip x"><span class="gc-cover">⇄</span>${crossLabels(g)}</span>`;
  return `<span class="gchip">${g.plaatje ? `<span class="gc-cover" data-img="${esc(g.plaatje)}"></span>` : `<span class="gc-cover leeg">${esc(initialen(g.naam))}</span>`}<span class="gc-naam">${esc(g.naam)}</span></span>`;
}
function initialen(naam) {
  const w = String(naam || "?").split(/\s+/).filter(Boolean);
  const cijfer = w.find((x) => /^\d+$/.test(x)) || "";
  return (w.filter((x) => !/^\d+$/.test(x)).map((x) => x[0]).join("").slice(0, 3) + cijfer).toUpperCase() || "?";
}

// ---------- Home: alleen banners (1.2-dev.8) ----------
function gamesBanner(d) {
  const echte = gesorteerdeGames(d.games.filter((g) => !g._crossover));
  const nX = d.games.filter((g) => g._crossover).length;
  if (!echte.length && !nX) return "";
  const covers = echte.slice(0, 4).map((g) => g.plaatje ? `<span class="gb-cover" data-img="${esc(g.plaatje)}"></span>` : `<span class="gb-cover leeg">${esc(initialen(g.naam))}</span>`).join("");
  const sub = [meervoud(echte.length, "game", "games"), nX ? meervoud(nX, "crossover", "crossovers") : "", echte[0] ? `${bewaard("p37_volgorde", "recent") === "az" ? "eerste" : "laatst"}: ${echte[0].naam}` : ""].filter(Boolean).join(" · ");
  return `<button class="carriere-banner games-banner" data-ga="#/games">
    <span class="gb-covers">${covers || `<span class="gb-cover leeg">⇄</span>`}</span>
    <span class="wb-tekst"><b>GAMES</b><small>${esc(sub)}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

function tekenHome() {
  const d = staat.data;
  app.innerHTML = `${kop("Project 37", "")}
  <main class="home">
    ${wrappedBanner(d)}
    ${gamesBanner(d)}
    ${lbsBanner(d)}
    ${carriereBanner(d)}
    ${kampBanner(d)}
    ${trofeeBanner(d)}
    ${uitdagingBanner(d)}
    ${d.games.length ? "" : `<div class="leegtekst">Er staan nog geen games in je gegevens.</div>`}
    <div class="exportregel onderaan">
      <span>Gegevens van ${esc(datumTekst(d.gemaakt))}${d.app_versie ? ` · Project 37 ${esc(d.app_versie)}` : ""}${DEV ? (d.dev ? " · dev-export" : " · release-export") : ""}</span>
      <button class="knop" data-actie="laden">${ICOON.laden} Gegevens bijwerken</button>
    </div>
    ${installKnop()}
    <p class="voet">Companion ${COMPANION_VERSIE}${DEV ? " DEV" : ""} · alleen bekijken · je gegevens blijven op dit apparaat<br><a class="link" href="#/controle">Installatie controleren</a></p>
  </main>`;
  activeerPlaatjes(app);
  window.scrollTo(0, staat.scroll.home || 0);
}

// ---------- Alle games (de tegels, vroeger op home) ----------
function tekenGames() {
  const d = staat.data;
  const volgorde = bewaard("p37_volgorde", "recent");
  // Crossovers samen achter één tegel (1.2-dev.4), anders wordt het druk
  const echte = d.games.filter((g) => !g._crossover);
  const crossovers = d.games.filter((g) => g._crossover);
  const tegels = gesorteerdeGames(echte).map((g) => `
    <button class="tegel${g._crossover ? " crossover" : ""}" data-ga="${esc(pad("g", g.id, g._crossover ? "lbs" : "autos"))}">
      ${g.plaatje ? `<div style="width:100%;height:100%" data-img="${esc(g.plaatje)}"></div>` : g._crossover ? `<div class="leeg xtegel"><span class="xchip">⇄ CROSSOVER</span><span class="xlabels">${crossLabels(g)}</span></div>` : `<div class="leeg">${f2004SVG()}</div>`}
      <div class="onder"><div class="naam">${esc(g.naam)}</div>
      <div class="tel">${meervoud(g.autos.length, "auto", "auto's")} · ${meervoud(g.circuits.length, "circuit", "circuits")} · ${meervoud(g.leaderboards.length, "leaderboard", "leaderboards")}</div></div>
    </button>`).join("") + (crossovers.length ? `
    <button class="tegel crossover" data-ga="#/crossovers">
      <div class="leeg xtegel"><span class="xchip">⇄ CROSSOVERS</span><span class="xlabels">${[...new Set(crossovers.flatMap((g) => g._crossover.map((x) => x.kort || x.naam)))].map((k, i) => `<span class="xlabel x${i % 6}">${esc(k)}</span>`).join("")}</span></div>
      <div class="onder"><div class="naam">Crossovers</div>
      <div class="tel">${meervoud(crossovers.length, "crossover", "crossovers")} · één circuit in meerdere games</div></div>
    </button>` : "");
  app.innerHTML = `${kop("Games", "", `<button class="icoonknop" data-ga="#/" aria-label="Terug">${ICOON.terug}</button>`)}
  <main>
    ${echte.length > 1 ? `<div class="schakel" role="group" aria-label="Volgorde">
      <button class="${volgorde === "recent" ? "aan" : ""}" data-volgorde="recent">Laatst gebruikt</button>
      <button class="${volgorde === "az" ? "aan" : ""}" data-volgorde="az">A-Z</button>
    </div>` : ""}
    ${d.games.length ? `<div class="tegels">${tegels}</div>` : `<div class="leegtekst">Er staan nog geen games in je gegevens.</div>`}
  </main>`;
  activeerPlaatjes(app);
  window.scrollTo(0, staat.scroll.games || 0);
}

// ---------- Alle crossovers (1.2-dev.4) ----------
function tekenCrossovers() {
  const lijst = staat.data.games.filter((g) => g._crossover);
  const rijen = [];
  for (const g of lijst) {
    for (const lb of [...g.leaderboards].sort((a, b) => b._laatst - a._laatst)) {
      const v = lb.voortgang || {};
      const { titel } = lbCircuit(g, lb);
      rijen.push({ laatst: lb._laatst, html: `<button class="rij" data-ga="${esc(pad("g", g.id, "lbs", lb.id))}" style="grid-template-columns:1fr auto">
        <div><div class="naam">${esc(lb.naam)} ${lb.gearchiveerd ? '<span class="label">ARCHIEF</span>' : ""}</div>
          <div class="sub">${esc(titel)} ${crossLabels(g)}</div>${voortgangHTML(lb)}</div>
        <div class="rechts" style="flex-direction:column;align-items:flex-end;gap:2px">
          <span>${meervoud(lb.tijden.filter((t) => t.positie).length, "tijd", "tijden")}</span>
          ${v.totaal ? `<span>${v.gereden} van ${v.totaal}</span>` : ""}
        </div>
      </button>` });
    }
  }
  rijen.sort((a, b) => b.laatst - a.laatst);
  app.innerHTML = `${kop("Crossovers", "Eén circuit in meerdere games", `<button class="icoonknop" data-ga="#/games" aria-label="Terug naar games">${ICOON.terug}</button>`)}
  <main><div class="paneel lijst">${rijen.length ? rijen.map((r) => r.html).join("") : `<div class="leegtekst">Nog geen crossovers.</div>`}</div></main>`;
  window.scrollTo(0, 0);
}

// ---------- Alle leaderboards samen (1.2-dev.7), net als de pc ----------
// Zonder de verborgen rondes van kampioenschappen.
function alleLbs(d) {
  const lijst = [];
  for (const g of d.games) for (const lb of g.leaderboards) if (!lb.kampioenschap) lijst.push({ g, lb });
  return lijst;
}

function lbsBanner(d) {
  const lijst = alleLbs(d).filter((x) => !x.lb.gearchiveerd);
  if (!lijst.length) return "";
  const nieuwste = [...lijst].sort((a, b) => b.lb._laatst - a.lb._laatst)[0];
  const games = new Set(lijst.map((x) => x.g.id)).size;
  return `<button class="carriere-banner lbs-banner" data-ga="#/lbs">
    <span class="kb-beker lb-icoon">${ICOON.stats}</span>
    <span class="wb-tekst"><b>LEADERBOARDS</b><small>${esc(meervoud(lijst.length, "leaderboard", "leaderboards"))} in ${esc(meervoud(games, "game", "games"))} · laatst: ${esc(nieuwste.lb.naam)}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

function alleLbsFilter() {
  if (!staat.alleLbs) staat.alleLbs = { zoek: "", game: "alle", status: "actief", volgorde: "recent" };
  return staat.alleLbs;
}

function alleLbsGefilterd() {
  const f = alleLbsFilter();
  const z = norm(f.zoek).split(/\s+/).filter(Boolean);
  const abc = (a, b) => tekst(a.lb.naam).localeCompare(tekst(b.lb.naam), "nl", { numeric: true, sensitivity: "base" });
  return alleLbs(staat.data).filter(({ g, lb }) =>
    (f.game === "alle" || (f.game === "crossover" ? !!g._crossover : String(g.id) === f.game)) &&
    (f.status === "alle" || (f.status === "archief") === !!lb.gearchiveerd) &&
    z.every((w) => (lb._zoek + " " + norm(g.naam)).includes(w)))
    .sort(f.volgorde === "az" ? abc : (a, b) => (b.lb._laatst || 0) - (a.lb._laatst || 0));
}

function alleLbsLijst() {
  const lijst = alleLbsGefilterd();
  return `<div class="aantal">${esc(meervoud(lijst.length, "leaderboard", "leaderboards"))}</div>
  <div class="paneel lijst">${lijst.length ? lijst.map(({ g, lb }) => lbRij(g, lb, null, true)).join("") : `<div class="leegtekst">Geen leaderboards gevonden.</div>`}</div>`;
}

function tekenAlleLbs() {
  const d = staat.data;
  const f = alleLbsFilter();
  const echte = d.games.filter((g) => !g._crossover && g.leaderboards.some((lb) => !lb.kampioenschap));
  const heeftX = d.games.some((g) => g._crossover && g.leaderboards.length);
  const knop = (veld, v, t) => `<button class="${f[veld] === v ? "aan" : ""}" data-lbsf="${veld}" data-v="${esc(v)}">${esc(t)}</button>`;
  app.innerHTML = `${kop("Leaderboards", "Alle games samen", `<button class="icoonknop" data-ga="#/" aria-label="Terug">${ICOON.terug}</button>`)}
  <main>
    <div class="zoekbalk"><input class="zoek" id="lbs-zoek" type="search" placeholder="Zoek leaderboard, circuit of game…" value="${esc(f.zoek)}" enterkeyhint="search"></div>
    ${echte.length + (heeftX ? 1 : 0) > 1 ? `<div class="schakel lbs-games">${knop("game", "alle", "Alle games")}${echte.map((g) => knop("game", String(g.id), g.naam)).join("")}${heeftX ? knop("game", "crossover", "⇄ Crossovers") : ""}</div>` : ""}
    <div class="lbs-rij2">
      <div class="schakel">${knop("status", "actief", "Actief")}${knop("status", "archief", "Archief")}${knop("status", "alle", "Alle")}</div>
      <div class="schakel">${knop("volgorde", "recent", "Laatst gereden")}${knop("volgorde", "az", "A-Z")}</div>
    </div>
    <div id="lbs-lijst">${alleLbsLijst()}</div>
  </main>`;
  activeerPlaatjes(app);
  $("#lbs-zoek").addEventListener("input", (e) => { f.zoek = e.target.value; $("#lbs-lijst").innerHTML = alleLbsLijst(); activeerPlaatjes($("#lbs-lijst")); });
  for (const b of app.querySelectorAll("[data-lbsf]")) {
    b.addEventListener("click", () => { f[b.dataset.lbsf] = b.dataset.v; staat.scroll.alleLbs = 0; tekenAlleLbs(); });
  }
  window.scrollTo(0, staat.scroll.alleLbs || 0);
}

// ---------- Jaaroverzicht (pc-app 1.2x): de eindkaart ----------
function jaren(d) { return Array.isArray(d.jaaroverzicht) ? d.jaaroverzicht.filter((j) => (j.overzichten || []).length) : []; }

function wrappedBanner(d) {
  const j = jaren(d)[0];
  if (!j) return "";
  // Nieuw jaaroverzicht (pc 2.0c): de banner valt op tot je hem opent.
  // De echte app alleen bij een afgelopen jaar; de dev-companion ook
  // bij het lopende jaar, zodat je het kunt testen.
  const nieuw = (!j.lopend || DEV) && Number(bewaard("wrapped_gezien", 0)) < Number(j.jaar);
  return `<button class="wrapped-banner${nieuw ? " nieuw" : ""}" data-ga="${esc(pad("jaar", j.jaar))}">
    ${nieuw ? `<span class="wb-nieuw">NIEUW</span>` : ""}
    <span class="wb-jaar">${esc(j.jaar)}</span>
    <span class="wb-tekst"><b>WRAPPED</b><small>${j.lopend ? "Jouw jaar tot nu toe" : "Jouw jaaroverzicht"} · ${meervoud(j.tijden, "tijd", "tijden")}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

function tekenJaar(r) {
  const d = staat.data;
  const lijst = jaren(d);
  const j = lijst.find((x) => x.jaar === r.jaar) || lijst[0];
  const terug = `<button class="icoonknop" data-ga="#/" aria-label="Terug naar games">${ICOON.terug}</button>`;
  if (!j) {
    app.innerHTML = `${kop("Jaaroverzicht", "", terug)}<main><div class="leegtekst">Er is nog geen jaaroverzicht. Op 1 januari staat je eerste klaar (maak daarna een nieuwe export).</div></main>`;
    return;
  }
  // Bekeken: de NIEUW-banner hoeft niet meer
  if (Number(bewaard("wrapped_gezien", 0)) < Number(j.jaar)) bewaar("wrapped_gezien", Number(j.jaar));
  const o = j.overzichten.find((x) => String(x.game_id ?? "") === String(r.game ?? "")) || j.overzichten[0];
  const jaarKnoppen = lijst.length > 1 ? `<div class="schakel" role="group" aria-label="Jaar">${lijst.map((x) =>
    `<button class="${x.jaar === j.jaar ? "aan" : ""}" data-ga="${esc(pad("jaar", x.jaar))}">${esc(x.jaar)}</button>`).join("")}</div>` : "";
  const gameKnoppen = j.overzichten.length > 1 ? `<div class="wrapped-games">${j.overzichten.map((x) =>
    `<button class="chip ${x === o ? "aan" : ""}" data-ga="${esc(x.game_id == null ? pad("jaar", j.jaar) : pad("jaar", j.jaar, x.game_id))}">${esc(x.titel)}</button>`).join("")}</div>` : "";
  const kaarten = (o.kaarten || []).map((k) => `<div class="eindkaart ${k.later ? "later" : ""}">
      <div class="ek-kop">${esc(k.kop)}</div><div class="ek-waarde">${esc(k.waarde)}</div>${k.sub ? `<div class="ek-sub">${esc(k.sub)}</div>` : ""}
    </div>`).join("");
  app.innerHTML = `${kop("Jaaroverzicht", j.lopend ? "Tot nu toe (dev)" : "", terug)}
  <main class="wrapped">
    ${jaarKnoppen}
    ${gameKnoppen}
    <section class="wrapped-kaart">
      <div class="wk-boven">PROJECT 37 · JOUW</div>
      <h2 class="wk-titel">${esc(j.jaar)} <span>WRAPPED</span></h2>
      ${o.game_id != null ? `<div class="wk-game">${esc(o.titel)}</div>` : ""}
      <div class="eindkaarten">${kaarten}</div>
    </section>
    <p class="voet">De dia's met Fenna bekijk je in Project 37 op de pc (Jaaroverzicht).</p>
  </main>`;
  window.scrollTo(0, 0);
}

// ---------- Filters ----------
function filters(g, tab) {
  const key = `${g.id}|${tab}`;
  if (!staat.filters[key]) {
    staat.filters[key] = { zoek: "", merk: new Set(), klasse: new Set(), categorie: new Set(), land: new Set(), bezit: "alle", fav: false, status: "actief" };
  }
  return staat.filters[key];
}

function aantalFilters(f, tab) {
  if (tab === "lbs") return f.status !== "actief" ? 1 : 0;
  return f.merk.size + f.klasse.size + f.categorie.size + f.land.size + (f.bezit !== "alle") + (f.fav ? 1 : 0);
}

function gefilterd(g, tab) {
  const f = filters(g, tab);
  const z = norm(f.zoek).split(/\s+/).filter(Boolean);
  const pastZoek = (s) => z.every((w) => s.includes(w));
  if (tab === "autos") {
    return g.autos.filter((a) =>
      pastZoek(a._zoek) &&
      (!f.merk.size || f.merk.has(merkVan(a) || "Zonder merk")) &&
      (!f.klasse.size || f.klasse.has(tekst(a.klasse))) &&
      (!f.categorie.size || f.categorie.has(tekst(a.categorie))) &&
      (f.bezit === "alle" || f.bezit === a._garage) &&
      (!f.fav || a.favoriet));
  }
  if (tab === "circuits") {
    return g.circuits.filter((c) =>
      pastZoek(c._zoek) &&
      (!f.land.size || f.land.has(tekst(c.land))) &&
      (!f.categorie.size || f.categorie.has(tekst(c.categorie))) &&
      (f.bezit === "alle" || f.bezit === c._garage) &&
      (!f.fav || c.favoriet));
  }
  return g.leaderboards.filter((lb) =>
    pastZoek(lb._zoek) &&
    (f.status === "alle" || (f.status === "archief") === !!lb.gearchiveerd))
    .sort(LB_VOLGORDE === "az"
      ? (a, b) => tekst(a.naam).localeCompare(tekst(b.naam), "nl", { numeric: true, sensitivity: "base" })
      : (a, b) => (b._laatst || 0) - (a._laatst || 0));
}

function waarden(lijst, veld) {
  return [...new Set(lijst.map((x) => tekst(x[veld])).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "nl", { numeric: true }));
}

function openFilters(g, tab) {
  const f = filters(g, tab);
  const items = tab === "autos" ? g.autos : g.circuits;
  // Inklapbare groep (Klasse, Land, Categorie): dicht, met "n gekozen".
  // Gekozen waarden bovenaan; bij veel waarden een zoekveldje.
  const gekozenTekst = (set) => (set.size ? `${set.size} gekozen` : "alle");
  const chipGroep = (naam, veld, set) => {
    const w = veld === "merk"
      ? [...new Set(items.map((a) => merkVan(a) || "Zonder merk"))].sort((a, b) => a.localeCompare(b, "nl", { numeric: true }))
      : waarden(items, veld);
    if (!w.length) return "";
    const volgorde = [...w.filter((v) => set.has(v)), ...w.filter((v) => !set.has(v))];
    return `<div class="groep inklap" data-groep="${veld}">
      <button class="gkop" data-klap aria-expanded="false"><span class="gnaam">${naam}</span>
        <span class="gtel ${set.size ? "aan" : ""}">${gekozenTekst(set)}</span>${ICOON.pijl}</button>
      <div class="ginhoud" hidden>
        ${w.length > 12 ? `<input class="gzoek" type="search" placeholder="Zoek ${naam.toLowerCase()}…" aria-label="Zoek ${naam.toLowerCase()}" enterkeyhint="search">` : ""}
        <div class="chips">${volgorde.map((v) => `<button class="chip ${set.has(v) ? "aan" : ""}" data-set="${veld}" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div>
        <div class="gleeg" hidden>Niets gevonden.</div>
      </div></div>`;
  };
  const keuze = (naam, veld, opties) => `<div class="groep"><div class="gnaam">${naam}</div><div class="chips">${
    opties.map(([v, t]) => `<button class="chip ${f[veld] === v ? "aan" : ""}" data-keuze="${veld}" data-v="${v}">${t}</button>`).join("")
  }</div></div>`;

  let inhoud;
  if (tab === "lbs") {
    inhoud = keuze("Leaderboards", "status", [["actief", "Actief"], ["archief", "Archief"], ["alle", "Alle"]]);
  } else {
    inhoud = (tab === "autos" ? chipGroep("Merk", "merk", f.merk) + chipGroep("Klasse", "klasse", f.klasse) : chipGroep("Land", "land", f.land)) +
      chipGroep("Categorie", "categorie", f.categorie) +
      (tab === "autos"
        ? keuze("Garage", "bezit", g.garage_stap
          ? [["alle", "Alle"], ["garage", "In garage"], ["gekocht", "Gekocht"], ["niet", "Niet in bezit"]]
          : [["alle", "Alle"], ["garage", "In bezit"], ["niet", "Niet in bezit"]])
        : keuze("Bezit", "bezit", [["alle", "Alle"], ["garage", "In bezit"], ["niet", "Niet in bezit"]])) +
      `<div class="groep"><div class="chips"><button class="chip ${f.fav ? "aan" : ""}" data-fav>${ICOON.hart} Alleen favorieten</button></div></div>`;
  }

  const root = $("#sheet-root");
  root.innerHTML = `<div class="sluier"><div class="venster filtervenster" role="dialog" aria-label="Filters">
    <h3>FILTERS</h3><div class="vinhoud">${inhoud}</div>
    <div class="acties"><button class="knop" data-wis>Alles wissen</button><button class="knop neon" data-sluit>Klaar</button></div>
  </div></div>`;
  document.body.style.overflow = "hidden";

  const sluit = () => { root.innerHTML = ""; document.body.style.overflow = ""; tekenLijstDeel(g, tab); };
  root.oninput = (e) => {
    if (!e.target.classList.contains("gzoek")) return;
    const groep = e.target.closest(".groep");
    const woorden = norm(e.target.value).split(/\s+/).filter(Boolean);
    let zichtbaar = 0;
    groep.querySelectorAll(".chip").forEach((c) => {
      const past = c.classList.contains("aan") || woorden.every((w) => norm(c.dataset.v).includes(w));
      c.hidden = !past;
      if (past) zichtbaar++;
    });
    $(".gleeg", groep).hidden = zichtbaar > 0;
  };
  root.onclick = (e) => {
    const el = e.target.closest("button");
    if (!el) { if (e.target.classList.contains("sluier")) sluit(); return; }
    if ("klap" in el.dataset) {
      const groep = el.closest(".groep");
      const open = el.getAttribute("aria-expanded") !== "true";
      el.setAttribute("aria-expanded", String(open));
      $(".ginhoud", groep).hidden = !open;
    } else if (el.dataset.set) {
      const set = f[el.dataset.set]; const v = el.dataset.v;
      set.has(v) ? set.delete(v) : set.add(v);
      el.classList.toggle("aan");
      const tel = $(".gtel", el.closest(".groep"));
      tel.textContent = gekozenTekst(set);
      tel.classList.toggle("aan", set.size > 0);
    } else if (el.dataset.keuze) {
      f[el.dataset.keuze] = el.dataset.v;
      el.parentElement.querySelectorAll(".chip").forEach((c) => c.classList.toggle("aan", c === el));
    } else if ("fav" in el.dataset) {
      f.fav = !f.fav; el.classList.toggle("aan");
    } else if ("wis" in el.dataset) {
      f.merk.clear(); f.klasse.clear(); f.categorie.clear(); f.land.clear(); f.bezit = "alle"; f.fav = false; f.status = "actief";
      sluit();
    } else if ("sluit" in el.dataset) sluit();
  };
}

// ---------- Game-scherm ----------
function tekenGame(r) {
  const g = game(r.game);
  onthoudGame(g.id);
  const tabs = [["autos", "Auto's", g.autos.length], ["circuits", "Circuits", g.circuits.length], ["lbs", "Leaderboards", g.leaderboards.length], ["stats", "Stats", null]];
  const f = filters(g, r.tab);
  const zoekHint = { autos: "Zoek op auto, klasse of jaar…", circuits: "Zoek op circuit, layout of land…", lbs: "Zoek op leaderboard of circuit…" }[r.tab];

  // Telefoon met iets geopend: alleen het detail laten zien
  if (r.id && !breed()) {
    app.innerHTML = `<div class="detailscherm">${kop(g.naam, "", `<button class="icoonknop" data-terug aria-label="Terug">${ICOON.terug}</button>`)}
      <main><div class="paneel">${detailHTML(g, r.tab, r.id)}</div></main></div>`;
    activeerPlaatjes(app);
    $(".detailscherm").scrollTop = 0;
    if (staat.schuif) { $(".detailscherm .detail").classList.add("schuif-" + staat.schuif); staat.schuif = null; }
    return;
  }

  app.innerHTML = `${kop(g.naam, "", `<button class="icoonknop" data-ga="${g._crossover ? "#/crossovers" : "#/games"}" aria-label="Terug">${ICOON.terug}</button>`)}
  <main>
    <nav class="tabs">${tabs.map(([k, t, n]) =>
      `<button class="tab ${k === r.tab ? "actief" : ""}" data-tab="${k}">${t}${n === null ? "" : `<span class="n">${n}</span>`}</button>`).join("")}</nav>
    <div class="werk">
      <div class="lijstkant">
        <div class="zoekbalk">
          <input class="zoek" type="search" placeholder="${zoekHint}" value="${esc(f.zoek)}" enterkeyhint="search" aria-label="Zoeken">
          <button class="icoonknop" data-filters aria-label="Filters">${ICOON.filter}<span class="badge" hidden></span></button>
        </div>
        <div class="groepbalk" hidden></div>
        <div class="aantal"></div>
        <div class="paneel lijst"></div>
      </div>
      <div class="detailkant paneel">${r.id ? detailHTML(g, r.tab, r.id) : `<div class="detail-leeg">${
        { autos: "Tik op een auto om het plaatje en de info te zien.", circuits: "Tik op een circuit om de plattegrond en de info te zien.", lbs: "Tik op een leaderboard om de tijden te zien." }[r.tab]}</div>`}</div>
    </div>
  </main>`;
  if (r.tab === "stats") {
    $(".werk").outerHTML = `<div class="werk-stats">${gameStatsHTML(g)}</div>`;
    stTekenLijnen(app);
    if (staat.schuif) { $(".werk-stats").classList.add("schuif-" + staat.schuif); staat.schuif = null; }
    window.scrollTo(0, staat.scroll[`${g.id}|stats`] || 0);
    return;
  }
  if (!breed()) $(".detailkant").hidden = true;

  const zoek = $(".zoek");
  zoek.addEventListener("input", () => { f.zoek = zoek.value; tekenLijstDeel(g, r.tab); });
  tekenLijstDeel(g, r.tab);
  activeerPlaatjes($(".detailkant"));
  if (staat.schuif) {
    (r.id ? $(".detailkant .detail") || $(".lijstkant") : $(".lijstkant")).classList.add("schuif-" + staat.schuif);
    staat.schuif = null;
  }
  const key = `${g.id}|${r.tab}`;
  if (!r.id || breed()) window.scrollTo(0, staat.scroll[key] || 0);
  if (breed()) staat.getekend = key;
  volgLijst();
}

function tekenAlleenDetail(g, r) {
  const kant = $(".detailkant");
  kant.innerHTML = detailHTML(g, r.tab, r.id);
  kant.scrollTop = 0;
  activeerPlaatjes(kant);
  const doel = pad("g", g.id, r.tab, r.id);
  document.querySelectorAll(".lijst .rij.gekozen").forEach((x) => x.classList.remove("gekozen"));
  document.querySelectorAll(".lijst .rij").forEach((x) => { if (x.dataset.ga === doel) x.classList.add("gekozen"); });
  if (staat.schuif) { ($(".detail", kant) || kant).classList.add("schuif-" + staat.schuif); staat.schuif = null; }
  staat.getekend = `${g.id}|${r.tab}`;
  volgLijst();
}

// Tablet: na swipen in het detail de gekozen rij links in beeld houden
function volgLijst() {
  if (staat.volgLijst) {
    staat.volgLijst = false;
    const rij = $(".rij.gekozen");
    if (rij) {
      const box = rij.getBoundingClientRect();
      const kop = $(".kop").getBoundingClientRect().bottom;
      if (box.top < kop + 20 || box.bottom > window.innerHeight - 40) rij.scrollIntoView({ block: "center" });
    }
  }
}

function tekenLijstDeel(g, tab) {
  const r = route();
  const f = filters(g, tab);
  const lijst = gefilterd(g, tab);
  const totaal = tab === "autos" ? g.autos.length : tab === "circuits" ? g.circuits.length : g.leaderboards.length;
  const n = aantalFilters(f, tab);
  const badge = $(".badge"); badge.hidden = !n; badge.textContent = n;
  $("[data-filters]").classList.toggle("aan", n > 0);
  const soort = { autos: ["auto", "auto's"], circuits: ["circuit", "circuits"], lbs: ["leaderboard", "leaderboards"] }[tab];
  $(".aantal").textContent = lijst.length === totaal
    ? meervoud(totaal, ...soort)
    : `${lijst.length} van ${meervoud(totaal, ...soort)}`;

  const el = $(".lijst");
  if (!lijst.length) {
    const b = $(".groepbalk"); if (b) b.hidden = true;
    el.innerHTML = `<div class="leegtekst">${totaal ? "Niets gevonden met deze zoekopdracht of filters." : `Nog geen ${soort[1]} in deze game.`}</div>`;
    return;
  }
  const gekozen = String(r.id || "");
  // 2.0-dev.3: groeperen (auto's op merk of klasse, circuits per circuit)
  const groepen = maakGroepen(g, tab, lijst);
  const balk = $(".groepbalk");
  if (balk) { balk.hidden = tab !== "autos" && tab !== "circuits"; balk.innerHTML = groepBalkHTML(g, tab, groepen); }
  if (groepen && tab === "autos") el.innerHTML = groepLijstHTML(g, tab, groepen, (a, kort) => autoRij(g, a, gekozen, kort));
  else if (groepen && tab === "circuits") el.innerHTML = groepLijstHTML(g, tab, groepen, (c, kort) => circuitRij(g, c, gekozen, kort));
  else if (tab === "autos") el.innerHTML = lijst.map((a) => autoRij(g, a, gekozen)).join("");
  else if (tab === "circuits") el.innerHTML = lijst.map((c) => circuitRij(g, c, gekozen)).join("");
  else el.innerHTML = lijst.map((lb) => lbRij(g, lb, gekozen)).join("");
  activeerPlaatjes(el);
}

// Zonder plaatje: neon-lijntekening (auto = F2004, circuit = Zandvoort)
function plaatsvervanger(soort) {
  return soort === "circuit" ? zandvoortSVG() : f2004SVG();
}

function duim(plaatje, soort) {
  const cls = soort === "circuit" ? "duim circuit" : "duim";
  return plaatje ? `<div class="${cls}" data-img="${esc(plaatje)}"></div>` : `<div class="${cls} leeg">${plaatsvervanger(soort)}</div>`;
}

function autoSub(a) {
  return [a.klasse, a.categorie, tekst(a.jaartal)].filter(Boolean).join(" · ");
}
function circuitSub(c) {
  return [c.land, lengteTekst(c.lengte), tekst(c.jaartal), c.categorie].filter(Boolean).join(" · ");
}

function autoRij(g, a, gekozen, kort = null) {
  return `<button class="rij ${bezit(a) ? "" : "niet-bezit"} ${String(a.id) === gekozen ? "gekozen" : ""}" data-ga="${esc(pad("g", g.id, "autos", a.id))}">
    ${duim(a.plaatje, "auto")}
    <div><div class="naam">${esc(kort || a.naam)}</div><div class="sub">${esc(autoSub(a))}</div></div>
    <div class="rechts">${a.mod ? '<span class="label">MOD</span>' : ""}${ICOON.garage(a._garage, garageTekst(g, a._garage))}${a.favoriet ? ICOON.hart : ""}</div>
  </button>`;
}

function circuitRij(g, c, gekozen, kort = null) {
  return `<button class="rij ${bezit(c) ? "" : "niet-bezit"} ${String(c.id) === gekozen ? "gekozen" : ""}" data-ga="${esc(pad("g", g.id, "circuits", c.id))}">
    ${duim(c.plaatje, "circuit")}
    <div><div class="naam">${esc(kort || circuitTitel(c.circuit, c.layout))}</div><div class="sub">${esc(kort ? [lengteTekst(c.lengte), tekst(c.jaartal), c.categorie].filter(Boolean).join(" · ") : circuitSub(c))}</div></div>
    <div class="rechts">${c.mod ? '<span class="label">MOD</span>' : ""}${ICOON.garage(c._garage, bezit(c) ? "In bezit" : "Niet in bezit")}${c.favoriet ? ICOON.hart : ""}</div>
  </button>`;
}

function lbCircuit(g, lb) {
  const c = lb.circuit_id != null ? g._circuitOpId.get(String(lb.circuit_id)) : null;
  return { circuit: c, titel: c ? circuitTitel(c.circuit, c.layout) : circuitTitel(lb.circuit, lb.layout) };
}

function periode(lb) {
  const van = lb.bouwjaar_van, tot = lb.bouwjaar_tot;
  if (van && tot) return van === tot ? `Bouwjaar ${van}` : `Bouwjaar ${van}–${tot}`;
  if (van) return `Bouwjaar vanaf ${van}`;
  if (tot) return `Bouwjaar t/m ${tot}`;
  return "";
}

// Leaderboard met een max aantal deelnemers dat vol is (of alles gereden)
function lbKlaar(lb) {
  const v = lb.voortgang || {};
  return !!(parseInt(lb.max_deelnemers, 10) > 0 && v.totaal && v.gereden >= v.totaal);
}

function voortgangHTML(lb) {
  const v = lb.voortgang;
  if (!v || !v.totaal) return "";
  const deel = Math.min(1, v.gereden / v.totaal);
  return `<div class="voortgang" title="${v.gereden} van ${v.totaal}"><i style="width:${(deel * 100).toFixed(1)}%"></i></div>`;
}

function lbRij(g, lb, gekozen, metGame = false) {
  const { titel } = lbCircuit(g, lb);
  const v = lb.voortgang || {};
  const sub = [titel, stRegelTekst(lb), periode(lb)].filter(Boolean).join(" · ");
  if (g._crossover) return lbRijX(g, lb, gekozen, sub, v, metGame);
  return `<button class="rij ${String(lb.id) === gekozen ? "gekozen" : ""}" data-ga="${esc(pad("g", g.id, "lbs", lb.id))}" style="grid-template-columns:1fr auto">
    <div><div class="naam">${esc(lb.naam)} ${lb.soort === "qualy" ? '<span class="label accent">QUALY</span>' : ""} ${lbKlaar(lb) ? '<span class="label accent">KLAAR</span>' : ""} ${lb.gearchiveerd ? '<span class="label">ARCHIEF</span>' : ""}</div>
      ${metGame ? `<div class="lb-game">${gameChip(g)}</div>` : ""}<div class="sub">${esc(sub)}</div>${voortgangHTML(lb)}</div>
    <div class="rechts" style="flex-direction:column;align-items:flex-end;gap:2px">
      <span>${meervoud(lb.tijden.filter((t) => t.positie).length, "tijd", "tijden")}</span>
      ${v.totaal ? `<span>${v.gereden} van ${v.totaal}</span>` : ""}
    </div>
  </button>`;
}

function lbRijX(g, lb, gekozen, sub, v, metGame = false) {
  return `<button class="rij ${String(lb.id) === gekozen ? "gekozen" : ""}" data-ga="${esc(pad("g", g.id, "lbs", lb.id))}" style="grid-template-columns:1fr auto">
    <div><div class="naam">${esc(lb.naam)} <span class="xchip klein">⇄ CROSSOVER</span> ${lb.gearchiveerd ? '<span class="label">ARCHIEF</span>' : ""}</div>
      ${metGame ? `<div class="lb-game">${gameChip(g)}</div><div class="sub">${esc(sub)}</div>` : `<div class="sub">${esc(sub)} ${crossLabels(g)}</div>`}${voortgangHTML(lb)}</div>
    <div class="rechts" style="flex-direction:column;align-items:flex-end;gap:2px">
      <span>${meervoud(lb.tijden.filter((t) => t.positie).length, "tijd", "tijden")}</span>
      ${v.totaal ? `<span>${v.gereden} van ${v.totaal}</span>` : ""}
    </div>
  </button>`;
}

// ---------- Details ----------
function detailHTML(g, tab, id) {
  if (tab === "autos") {
    const a = g._autoOpId.get(String(id));
    return a ? autoDetail(g, a) : `<div class="leegtekst">Deze auto staat niet (meer) in je gegevens.</div>`;
  }
  if (tab === "circuits") {
    const c = g._circuitOpId.get(String(id));
    return c ? circuitDetail(g, c) : `<div class="leegtekst">Dit circuit staat niet (meer) in je gegevens.</div>`;
  }
  const lb = g._lbOpId.get(String(id));
  return lb ? lbDetail(g, lb) : `<div class="leegtekst">Dit leaderboard staat niet (meer) in je gegevens.</div>`;
}

function grootPlaatje(plaatje, soort) {
  const cls = soort === "circuit" ? "groot circuit" : "groot";
  return plaatje ? `<div class="${cls}" data-img="${esc(plaatje)}" role="button" tabindex="0" aria-label="Foto op volledig scherm"></div>` : `<div class="${cls} leeg">${plaatsvervanger(soort)}</div>`;
}

function autoDetail(g, a) {
  const sub = [a.klasse, a.categorie, tekst(a.jaartal), garageTekst(g, a._garage), a.mod ? "Mod" : ""].filter(Boolean).join("  ·  ");
  const rijen = AUTO_INFO.filter(([k]) => tekst(a[k])).map(([k, t]) => `<dt>${t}</dt><dd>${esc(a[k])}</dd>`).join("");
  // Tijden van deze auto op leaderboards
  const naam = norm(a.naam);
  const tijden = [];
  for (const lb of g.leaderboards) {
    for (const t of lb.tijden) {
      if ((t.auto_id != null && String(t.auto_id) === String(a.id)) || (t.auto_id == null && norm(t.auto) === naam)) {
        tijden.push([lb, t]);
      }
    }
  }
  tijden.sort((x, y) => (x[1].positie || 9999) - (y[1].positie || 9999));
  return `<div class="detail">
    ${grootPlaatje(a.plaatje, "auto")}
    <h2>${esc(a.naam)} ${a.favoriet ? ICOON.hart : ""}</h2>
    ${voorheenTekst(a, "auto") ? `<div class="voorheen">${esc(voorheenTekst(a, "auto"))}</div>` : ""}
    <div class="sub">${esc(sub)}</div>
    ${rijen ? `<dl class="gegevens">${rijen}</dl>` : `<p class="sub" style="margin-top:14px">Nog geen extra info voor deze auto.</p>`}
    ${vroegerHTML(a, "auto")}
    ${autoExtrasHTML(a)}
    ${tijden.length ? `<div class="kopje">Op leaderboards</div>${tijden.map(([lb, t]) => `
      <button class="koppeling" data-ga="${esc(pad("g", g.id, "lbs", lb.id))}">
        <span>${esc(lb.naam)}${lb.gearchiveerd ? ' <span class="label">ARCHIEF</span>' : ""}</span>
        <span class="r">${t.positie ? `P${t.positie} · ` : ""}${esc(t.tijd || "")}</span>
      </button>`).join("")}` : ""}
  </div>`;
}

function circuitDetail(g, c) {
  const rijen = [["Land", c.land], ["Lengte", lengteTekst(c.lengte)], ["Jaartal", tekst(c.jaartal)], ["Categorie", c.categorie],
    ["In bezit", bezit(c) ? "Ja" : "Nee"], ["Mod", c.mod ? "Ja" : ""]]
    .filter(([, v]) => tekst(v)).map(([t, v]) => `<dt>${t}</dt><dd>${esc(v)}</dd>`).join("");
  const lbs = g.leaderboards.filter((lb) => lb.circuit_id != null && String(lb.circuit_id) === String(c.id));
  return `<div class="detail">
    ${grootPlaatje(c.plaatje, "circuit")}
    <h2>${esc(circuitTitel(c.circuit, c.layout))} ${c.favoriet ? ICOON.hart : ""}</h2>
    ${voorheenTekst(c, "circuit") ? `<div class="voorheen">${esc(voorheenTekst(c, "circuit"))}</div>` : ""}
    <dl class="gegevens">${rijen}</dl>
    ${vroegerHTML(c, "circuit")}
    ${lbs.length ? `<div class="kopje">Leaderboards op dit circuit</div>${lbs.map((lb) => `
      <button class="koppeling" data-ga="${esc(pad("g", g.id, "lbs", lb.id))}">
        <span>${esc(lb.naam)}${lb.gearchiveerd ? ' <span class="label">ARCHIEF</span>' : ""}</span>
        <span class="r">${meervoud(lb.tijden.filter((t) => t.positie).length, "tijd", "tijden")}</span>
      </button>`).join("")}` : ""}
  </div>`;
}

function snelheid(lengteKm, gemMs, eenheid) {
  const km = parseFloat(String(lengteKm ?? "").replace(",", "."));
  if (!km || !gemMs) return null;
  const kmu = km / (gemMs / 3600000);
  return eenheid === "kmh" ? kmu : kmu / KM_PER_MIJL;
}

// De laatst toegevoegde tijd, zoals de pc (geïmporteerde tellen niet mee)
function nieuwsteTijd(lb) {
  let beste = null, ms = 0;
  for (const t of lb.tijden) {
    const d = t.geimporteerd ? 0 : Date.parse(t.datum) || 0;
    if (d > ms) { ms = d; beste = t; }
  }
  return beste;
}

function lbDetail(g, lb) {
  const nieuwste = nieuwsteTijd(lb);
  const { circuit, titel } = lbCircuit(g, lb);
  const qualy = lb.soort === "qualy";
  const eenheid = lb.eenheid === "kmh" ? "kmh" : "mph";
  const eenheidTekst = eenheid === "kmh" ? "km/u" : "mph";
  const grid = qualy ? (lb.grid === 0 ? 0 : parseInt(lb.grid ?? 33, 10) || 0) : 0;
  const geldig = lb.tijden.filter((t) => t.positie);
  const ongeldig = lb.tijden.filter((t) => !t.positie);
  const beste = geldig.length ? geldig[0].ms : null;
  const lengte = circuit ? circuit.lengte : null;
  const v = lb.voortgang || {};

  const labels = [
    titel ? `<button class="label link" data-ga="${circuit ? esc(pad("g", g.id, "circuits", circuit.id)) : ""}" ${circuit ? "" : "disabled"}>${esc(titel)}</button>` : "",
    stRegelTekst(lb) ? `<span class="label">${esc(stRegelTekst(lb))}</span>` : "",
    periode(lb) ? `<span class="label">${esc(periode(lb))}</span>` : "",
    lb.zonder_mods ? `<span class="label">Zonder mods</span>` : "",
    parseInt(lb.max_deelnemers, 10) > 0 ? `<span class="label${lbKlaar(lb) ? " accent" : ""}">${lbKlaar(lb) ? "KLAAR · " : ""}max ${parseInt(lb.max_deelnemers, 10)} deelnemers</span>` : "",
    qualy ? `<span class="label accent">Qualy · ${esc(lb.rondes || 4)} rondes${grid ? ` · grid van ${grid}` : ""}</span>` : "",
    lb.gearchiveerd ? `<span class="label">Archief</span>` : "",
    g._crossover ? `<span class="xchip">⇄ CROSSOVER</span>${crossLabels(g)}` : "",
  ].filter(Boolean).join("");
  const statsKnop = `<button class="knop neon klein stats-knop" data-ga="${esc(pad("g", g.id, "lbs", lb.id, "stats"))}">${ICOON.stats} Statistieken</button>`;

  const rij = (t) => {
    const pos = t.positie;
    let status = "";
    if (qualy && pos) status = grid && pos > grid ? "GEBUMPT" : pos === 1 ? "★ POLE" : pos <= 6 ? "FAST SIX" : "";
    let rechtsOnder = "";
    if (pos && beste != null) {
      if (qualy) {
        const s = snelheid(lengte, t.ms, eenheid);
        const s1 = snelheid(lengte, beste, eenheid);
        if (s) rechtsOnder = pos === 1 ? `${s.toFixed(3).replace(".", ",")} ${eenheidTekst}` :
          `${s.toFixed(3).replace(".", ",")} ${eenheidTekst} · −${(s1 - s).toFixed(3).replace(".", ",")}`;
      } else if (pos > 1) {
        rechtsOnder = verschilTekst(t.ms - beste);
      }
    }
    const auto = t.auto_id != null ? g._autoOpId.get(String(t.auto_id)) : g._autoOpNaam.get(norm(t.auto));
    const sub = [status, t.klasse, datumTekst(t.datum, false)].filter(Boolean).join("  ·  ");
    const cls = ["lb-rij", pos >= 1 && pos <= 3 ? `podium p${pos}` : "", qualy && grid && pos > grid ? "gebumpt" : "", t === nieuwste ? "nieuwste" : ""].join(" ");
    const doel = auto ? `data-ga="${esc(pad("g", g.id, "autos", auto.id))}"` : "";
    return `<${auto ? "button" : "div"} class="${cls}" ${doel}>
      <div class="pos"${t === nieuwste ? ' title="Nieuwste tijd"' : ""}>${pos || "–"}</div>
      <div><div class="auto">${esc(t.auto)}${crossGame(g, t) ? ` <span class="xlabel x${Math.max(0, (g._crossover || []).findIndex((x) => (x.kort || x.naam) === crossGame(g, t))) % 6}">${esc(crossGame(g, t))}</span>` : ""}</div><div class="sub">${esc(sub)}</div></div>
      <div><div class="tijd">${esc(t.tijd || "")}</div><div class="delta">${esc(rechtsOnder || (pos ? "" : "ongeldig"))}</div></div>
      ${Array.isArray(t.rondes) && t.rondes.length ? `<div class="rondes">Rondes: ${t.rondes.map(esc).join("  ")}</div>` : ""}
      ${tekst(t.opmerking) ? `<div class="opm">“${esc(t.opmerking)}”</div>` : ""}
    </${auto ? "button" : "div"}>`;
  };

  return `<div class="detail">
    <h2 style="margin-top:0">${esc(lb.naam)}</h2>
    <div class="lb-info">${labels}</div>
    ${statsKnop}
    ${v.totaal ? `<div class="sub" style="margin-top:12px">${parseInt(lb.max_deelnemers, 10) > 0 ? `${v.gereden} van ${v.totaal} plekken gevuld${lbKlaar(lb) ? " · KLAAR!" : ` · nog ${v.totaal - v.gereden} vrij`}` : `${v.gereden} van ${v.totaal} auto's gereden${v.gereden >= v.totaal ? " · compleet!" : ""}`}</div>${voortgangHTML(lb)}` : ""}
    ${lb.last_update ? `<div class="sub" style="margin-top:8px">Bijgewerkt ${esc(datumTekst(lb.last_update))}</div>` : ""}
    <div class="lb-tabel">
      ${geldig.length || ongeldig.length ? geldig.map(rij).join("") + ongeldig.map(rij).join("") : `<div class="leegtekst">Nog geen tijden op dit leaderboard.</div>`}
    </div>
  </div>`;
}

// ---------- Statistieken van één leaderboard (eigen scherm) ----------
function tekenLbStats(r) {
  const g = game(r.game);
  const lb = g._lbOpId.get(String(r.id));
  if (!lb) return ga(pad("g", g.id, "lbs"), true);
  app.innerHTML = `<div class="detailscherm statsscherm">${kop(lb.naam, "Statistieken", `<button class="icoonknop" data-terug aria-label="Terug">${ICOON.terug}</button>`)}
    <main>${lbStatsHTML(g, lb)}</main></div>`;
  $(".statsscherm").scrollTop = 0;
  stTekenLijnen(app);
}

// ------------------------------------------------------------
// Klikken
// ------------------------------------------------------------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-ga],[data-actie],[data-tab],[data-terug],[data-filters],[data-volgorde]");
  if (!el || el.closest("#sheet-root")) return;
  const r = route();
  if (el.dataset.ga) {
    if (r.scherm === "home") staat.scroll.home = window.scrollY;
    if (r.scherm === "games") staat.scroll.games = window.scrollY;
    if (r.scherm === "carriere" && r.item === null) staat.scroll[`c|${r.id}|${r.tab}`] = window.scrollY;
    if (r.scherm === "kampen") staat.scroll.kampen = window.scrollY;
    if (r.scherm === "alle-lbs") staat.scroll.alleLbs = window.scrollY;
    if (r.scherm === "kamp" && r.tab === "rondes" && r.item === null) staat.scroll[`k|${r.id}|${r.tab}`] = window.scrollY;
    // Tablet: ook als er al iets open staat (anders springt de lijst naar boven)
    if (r.scherm === "game" && (!r.id || breed())) staat.scroll[`${r.game}|${r.tab}`] = window.scrollY;
    // Op een tablet: een andere auto kiezen vervangt de vorige (geen
    // lange rij om terug door te bladeren)
    const zelfdeLijst = r.scherm === "game" && breed() && r.id && el.closest(".lijst");
    ga(el.dataset.ga, !!zelfdeLijst);
  } else if (el.dataset.volgorde) {
    bewaar("p37_volgorde", el.dataset.volgorde);
    staat.scroll.games = 0;
    teken();
  } else if (el.dataset.actie === "installeer") {
    installeer();
  } else if (el.dataset.actie === "laden") {
    kiesExport();
  } else if (el.dataset.tab) {
    staat.scroll[`${r.game}|${r.tab}`] = window.scrollY;
    ga(pad("g", r.game, el.dataset.tab), true);
  } else if ("terug" in el.dataset) {
    history.length > 1 ? history.back() : ga(pad("g", r.game, r.tab), true);
  } else if ("filters" in el.dataset) {
    openFilters(game(r.game), r.tab);
  }
});

$("#file").addEventListener("change", (e) => {
  const f = e.target.files && e.target.files[0];
  if (f) leesExport(f);
});

window.addEventListener("hashchange", () => { $("#sheet-root").innerHTML = ""; teken(); });

// Van telefoon- naar tabletweergave (draaien, scherm splitsen): opnieuw tekenen
let breedNu = breed();
window.addEventListener("resize", () => {
  schaal();
  if (breed() !== breedNu) { breedNu = breed(); teken(); }
});


// ------------------------------------------------------------
// Swipen tussen de tabbladen (Auto's, Circuits, Leaderboards)
// ------------------------------------------------------------
const TABS = ["autos", "circuits", "lbs", "stats"];
let veeg = null;
document.addEventListener("touchstart", (e) => {
  veeg = null;
  const r = route();
  if (r.scherm !== "game" || r.stats || e.touches.length !== 1) return;
  if (e.target.closest(".kop, input, .sluier, #sheet-root")) return;
  // In het detail (los scherm op de telefoon, rechterkant op de tablet):
  // naar de vorige of volgende uit de lijst
  const inDetail = r.id && (!breed() || e.target.closest(".detailkant"));
  if (!inDetail && e.target.closest(".detailkant")) return;
  const t = e.touches[0];
  const rand = 28;   // vlak bij de rand = het terug-gebaar van Android
  if (t.clientX < rand || t.clientX > window.innerWidth - rand) return;
  veeg = { x: t.clientX, y: t.clientY, tijd: Date.now(), detail: !!inDetail };
}, { passive: true });
document.addEventListener("touchend", (e) => {
  if (!veeg) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - veeg.x, dy = t.clientY - veeg.y;
  const snel = Date.now() - veeg.tijd < 700;
  const detail = veeg.detail;
  if (!snel || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) { veeg = null; return; }
  veeg = null;
  const r = route();
  if (detail) {
    const g = game(r.game);
    const lijst = opSchermVolgorde(g, r.tab, gefilterd(g, r.tab));
    const i = lijst.findIndex((x) => String(x.id) === String(r.id)) + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= lijst.length) { melding(dx < 0 ? "Dit is de laatste" : "Dit is de eerste"); return; }
    staat.schuif = dx < 0 ? "links" : "rechts";
    staat.scroll[`${r.game}|${r.tab}`] = window.scrollY;
    staat.volgLijst = true;   // tablet: de lijst links meeschuiven
    ga(pad("g", r.game, r.tab, lijst[i].id), true);
    return;
  }
  const i = TABS.indexOf(r.tab) + (dx < 0 ? 1 : -1);
  if (i < 0 || i >= TABS.length) return;
  staat.scroll[`${r.game}|${r.tab}`] = window.scrollY;
  staat.schuif = dx < 0 ? "links" : "rechts";
  ga(pad("g", r.game, TABS[i]), true);
}, { passive: true });

// ------------------------------------------------------------
// Installeren + controle
// ------------------------------------------------------------
let installVraag = null;      // het installeer-aanbod van de browser
let installGezien = false;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installVraag = e;
  installGezien = true;
  const r = route();
  if (r.scherm !== "game") teken();
});
window.addEventListener("appinstalled", () => {
  installVraag = null;
  melding("Project 37 is geïnstalleerd");
  teken();
});

const alsApp = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function installKnop() {
  if (!installVraag || alsApp()) return "";
  return `<p style="margin-top:14px;text-align:center"><button class="knop" data-actie="installeer">${ICOON.laden} App installeren</button></p>`;
}

async function installeer() {
  if (!installVraag) return;
  installVraag.prompt();
  const keuze = await installVraag.userChoice.catch(() => null);
  if (keuze && keuze.outcome === "accepted") installVraag = null;
  teken();
}

async function controleer() {
  const uit = [];
  const zet = (ok, naam, info = "") => uit.push({ ok, naam, info });
  zet(window.isSecureContext, "Beveiligde verbinding (https)", location.origin);
  zet(alsApp() ? true : null, "Geopend als app", alsApp() ? "ja" : "nee, in de browser");
  zet(installGezien ? true : null, "Browser biedt installeren aan", installGezien ? "ja" : "nog niet (nee)");

  const link = document.querySelector('link[rel="manifest"]');
  let manifest = null;
  try {
    const res = await fetch(link.href, { cache: "no-store" });
    const type = res.headers.get("content-type") || "?";
    const txt = await res.text();
    zet(res.ok, "App-paspoort (manifest) bereikbaar", `${res.status} · ${type}`);
    try { manifest = JSON.parse(txt); zet(true, "App-paspoort leesbaar", `naam: ${manifest.name || "?"}`); }
    catch (e) { zet(false, "App-paspoort leesbaar", "geen geldige JSON: " + txt.slice(0, 60)); }
  } catch (e) {
    zet(false, "App-paspoort (manifest) bereikbaar", String(e));
  }
  if (manifest) {
    zet(!!manifest.start_url && ["standalone", "fullscreen", "minimal-ui"].includes(manifest.display),
      "Start en weergave", `${manifest.start_url} · ${manifest.display}`);
    for (const icon of manifest.icons || []) {
      const url = new URL(icon.src, link.href).href;
      const maat = await new Promise((ok) => {
        const img = new Image();
        img.onload = () => ok(`${img.naturalWidth}x${img.naturalHeight}`);
        img.onerror = () => ok(null);
        img.src = url + (url.includes("?") ? "&" : "?") + "c=" + Date.now();
      });
      zet(!!maat, `Logo ${icon.sizes} (${icon.purpose || "any"})`, maat ? `geladen, ${maat}` : `niet te laden: ${icon.src}`);
    }
  }
  if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
    zet(!!reg, "Offline-hulp (service worker) aangemeld", reg ? (reg.active ? "actief" : "wordt gestart") : "nee");
    zet(!!navigator.serviceWorker.controller ? true : null, "Offline-hulp regelt deze pagina", navigator.serviceWorker.controller ? "ja" : "nog niet (pagina een keer verversen)");
  } else {
    zet(false, "Offline-hulp (service worker)", "niet ondersteund");
  }
  zet(null, "Browser", navigator.userAgent);
  return uit;
}

async function tekenControle() {
  app.innerHTML = `${kop("Controle", "Installatie", `<button class="icoonknop" data-ga="#/" aria-label="Terug">${ICOON.terug}</button>`)}
    <main><div class="paneel detail" id="controle"><p class="sub">Bezig met controleren…</p></div></main>`;
  const uit = await controleer();
  const teken1 = (x) => x.ok === true ? '<b style="color:#4ADE80">✓</b>' : x.ok === false ? '<b style="color:var(--fout)">✗</b>' : '<b style="color:var(--tekst-zacht)">•</b>';
  const tekstVoorKopie = uit.map((x) => `${x.ok === true ? "OK" : x.ok === false ? "FOUT" : "--"}  ${x.naam}: ${x.info}`).join("\n");
  $("#controle").innerHTML = `
    <p class="sub">Maak hier een screenshot van en stuur die naar Claude.</p>
    <dl class="gegevens" style="grid-template-columns:auto 1fr;gap:10px 12px">
      ${uit.map((x) => `<dt>${teken1(x)}</dt><dd><div>${esc(x.naam)}</div><div class="sub" style="font-weight:400;overflow-wrap:anywhere">${esc(x.info)}</div></dd>`).join("")}
    </dl>
    ${installKnop()}
    <p style="text-align:center;margin-top:16px"><button class="knop" id="kopieer">Kopiëren als tekst</button></p>`;
  $("#kopieer").onclick = () => {
    (navigator.clipboard ? navigator.clipboard.writeText(tekstVoorKopie) : Promise.reject())
      .then(() => melding("Gekopieerd"), () => melding("Kopiëren lukte niet, maak een screenshot", true));
  };
}

// ------------------------------------------------------------
// Starten
// ------------------------------------------------------------
(async function start() {
  schaal();
  try {
    const data = await Opslag.get("kv", "data");
    if (data && data.formaat === FORMAAT) {
      staat.data = bereidVoor(data);
      zetThema(data.thema);
      zetAchtergrond(data);
    }
  } catch (err) {
    console.error(err);
    melding("De opgeslagen gegevens konden niet gelezen worden. Laad ze opnieuw.", true);
  }
  teken();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
