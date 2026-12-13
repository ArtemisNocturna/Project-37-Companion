/* ------------------------------------------------------------
   Project 37 companion – 2.0-dev.3 (gelijk met pc 2.0zx t/m 2.0zzc)
   - Merk per auto + groeperen op Merk / Klasse / Uit (pc 2.0zx)
   - Vroeger: oude namen van auto's en circuits (pc 2.0zy)
   - Circuits als groep met layouts die je openklapt (pc 2.0zw)
   - Knoppen en randen in vlagkleuren (pc 2.0zzb/2.0zzc)
   Gebruikt de hulpjes uit app.js; wordt eerder geladen.
   ------------------------------------------------------------ */

// ---------- Merk ----------
function merkVan(a) {
  return tekst(a && a.merk);
}

// De naam zonder het merk ervoor ('Porsche 911 GT3 R' -> '911 GT3 R'),
// alleen om te tonen onder een merk-kopje. Staat het merk verderop in
// de naam (Enzo Ferrari), dan zonder dat merk.
function modelNaam(a) {
  const naam = tekst(a.naam).replace(/\s+/g, " ");
  const merk = merkVan(a);
  if (!merk || !naam) return naam;
  const w = naam.split(" ");
  const m = norm(merk).replace(/-/g, " ").split(/\s+/).filter(Boolean);
  const plat = (s) => norm(s).replace(/-/g, " ");
  for (let start = 0; start < w.length; start++) {
    // Woorden (met streepjes los) vanaf hier
    const rest = w.slice(start).join(" ").replace(/-/g, " - ").split(/\s+/);
    let i = 0, j = 0;
    while (i < rest.length && j < m.length) {
      if (rest[i] === "-") { i++; continue; }
      if (plat(rest[i]) !== m[j]) break;
      i++; j++;
    }
    if (j === m.length) {
      while (rest[i] === "-") i++;
      const uit = [...w.slice(0, start), rest.slice(i).join(" ").replace(/ - /g, "-")].join(" ").trim().replace(/^-+|-+$/g, "").trim();
      return uit || naam;
    }
  }
  return naam;
}

// ---------- Groeperen ----------
const GROEP_WIJZEN = { autos: [["merk", "Merk"], ["klasse", "Klasse"], ["uit", "Uit"]], circuits: [["circuit", "Circuit"], ["uit", "Uit"]] };

function groepWijze(g, tab) {
  const standaard = tab === "autos" ? "merk" : "circuit";
  const w = bewaard(`p37_groep_${tab}_${g.id}`, standaard);
  return GROEP_WIJZEN[tab].some(([k]) => k === w) ? w : standaard;
}

function openGroepen(g, tab) {
  staat.open = staat.open || {};
  const key = `${g.id}|${tab}|${groepWijze(g, tab)}`;
  if (!staat.open[key]) staat.open[key] = new Set();
  return staat.open[key];
}

const abcNl = (a, b) => a.localeCompare(b, "nl", { numeric: true, sensitivity: "base" });

// Groepen van minstens 2; losse items staan gewoon tussen de groepen.
// Uitkomst: [{key, naam, info, items}] op A-Z, of null bij 'uit'.
function maakGroepen(g, tab, lijst) {
  const wijze = groepWijze(g, tab);
  if (wijze === "uit" || tab === "lbs" || tab === "stats") return null;
  const naamVan = tab === "circuits"
    ? (c) => tekst(c.circuit)
    : wijze === "merk" ? (a) => merkVan(a) || "Zonder merk" : (a) => tekst(a.klasse) || "Zonder klasse";
  const map = new Map();
  for (const x of lijst) {
    const naam = naamVan(x);
    const key = norm(naam);
    if (!map.has(key)) map.set(key, { key, naam, items: [] });
    map.get(key).items.push(x);
  }
  const groepen = [...map.values()].sort((a, b) =>
    (a.naam.startsWith("Zonder ") - b.naam.startsWith("Zonder ")) || abcNl(a.naam, b.naam));
  for (const gr of groepen) {
    if (tab === "circuits") {
      // Zelfde volgorde als vaak in de game: GP eerst, dan namen, dan jaartallen
      const soort = (c) => { const l = tekst(c.layout); return !l || /^(gp|grand prix)$/i.test(l) ? 0 : /^\d{4}\b/.test(l) ? 2 : 1; };
      gr.items.sort((a, b) => (soort(a) - soort(b)) || abcNl(tekst(a.layout), tekst(b.layout)));
      gr.info = [tekst(gr.items[0].land), meervoud(gr.items.length, "layout", "layouts")].filter(Boolean).join(" · ");
    } else {
      gr.items.sort((a, b) => abcNl(wijze === "merk" ? modelNaam(a) : tekst(a.naam), wijze === "merk" ? modelNaam(b) : tekst(b.naam)));
      // '12 auto's · GT3, GT4, Cup' (bij klasse: de categorieën), net als de pc
      const veld = wijze === "klasse" ? "categorie" : "klasse";
      const tel = new Map();
      for (const a of gr.items) { const v = tekst(a[veld]); if (v) tel.set(v, (tel.get(v) || 0) + 1); }
      const top = [...tel.keys()].sort((x, y) => (tel.get(y) - tel.get(x)) || abcNl(x, y));
      gr.info = meervoud(gr.items.length, "auto", "auto's") + (top.length ? " · " + top.slice(0, 3).join(", ") + (top.length > 3 ? ", …" : "") : "");
    }
  }
  return groepen;
}

// Zoeken of filteren: alle groepen open (net als de pc)
function zoektOfFiltert(g, tab) {
  const f = filters(g, tab);
  return !!tekst(f.zoek) || aantalFilters(f, tab) > 0;
}

// Volgorde zoals op het scherm (voor swipen in het detail)
function opSchermVolgorde(g, tab, lijst) {
  const groepen = maakGroepen(g, tab, lijst);
  return groepen ? groepen.flatMap((gr) => gr.items) : lijst;
}

function groepBalkHTML(g, tab, groepen) {
  if (tab !== "autos" && tab !== "circuits") return "";
  const wijze = groepWijze(g, tab);
  const echte = (groepen || []).filter((gr) => gr.items.length > 1);
  const open = openGroepen(g, tab);
  const allesOpen = zoektOfFiltert(g, tab) || (echte.length && echte.every((gr) => open.has(gr.key)));
  return `<span class="gb-tekst">Groeperen</span>
    <div class="gb-keuze">${GROEP_WIJZEN[tab].map(([k, t]) =>
      `<button class="chip klein ${k === wijze ? "aan" : ""}" data-groepwijze="${k}">${t}</button>`).join("")}</div>
    ${echte.length ? `<button class="gb-alles" data-allesopen="${allesOpen ? "dicht" : "open"}">${allesOpen ? "Alles dicht" : "Alles open"}</button>` : ""}`;
}

function groepKopHTML(gr, open) {
  return `<button class="groepkop ${open ? "open" : ""}" data-groepkop="${esc(gr.key)}" aria-expanded="${open}">
    <span class="gk-pijl">${ICOON.pijl}</span>
    <div><div class="naam">${esc(gr.naam)}</div><div class="sub">${esc(gr.info)}</div></div>
    <span class="gk-tel">${gr.items.length}</span>
  </button>`;
}

// De lijst met groepkopjes. rij(item, naamOnderKop) tekent één regel.
function groepLijstHTML(g, tab, groepen, rij) {
  const open = openGroepen(g, tab);
  const alles = zoektOfFiltert(g, tab);
  const wijze = groepWijze(g, tab);
  const gekozen = String(route().id || "");
  let html = "";
  for (const gr of groepen) {
    if (gr.items.length === 1) { html += rij(gr.items[0], null); continue; }
    // Staat er iets open in deze groep (tablet), dan de groep ook open
    const isOpen = alles || open.has(gr.key) || gr.items.some((x) => String(x.id) === gekozen);
    html += groepKopHTML(gr, isOpen);
    if (!isOpen) continue;
    html += `<div class="groepinhoud">${gr.items.map((x) =>
      rij(x, tab === "circuits" ? (tekst(x.layout) || "Standaard") : wijze === "merk" ? modelNaam(x) : null)).join("")}</div>`;
  }
  return html;
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-groepwijze],[data-groepkop],[data-allesopen]");
  if (!el || el.closest("#sheet-root")) return;
  const r = route();
  const g = game(r.game);
  if (!g) return;
  if (el.dataset.groepwijze) {
    bewaar(`p37_groep_${r.tab}_${g.id}`, el.dataset.groepwijze);
  } else if (el.dataset.groepkop !== undefined) {
    const open = openGroepen(g, r.tab);
    const k = el.dataset.groepkop;
    open.has(k) ? open.delete(k) : open.add(k);
  } else if (el.dataset.allesopen) {
    const open = openGroepen(g, r.tab);
    open.clear();
    if (el.dataset.allesopen === "open") {
      for (const gr of maakGroepen(g, r.tab, gefilterd(g, r.tab)) || []) open.add(gr.key);
    }
  }
  tekenLijstDeel(g, r.tab);
});

// ---------- Vroeger (oude namen) ----------
function datumKort(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(tekst(iso));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : tekst(iso);
}

function eerderLijst(item) {
  return (Array.isArray(item && item.eerder) ? item.eerder : []).filter((h) => h && h.oud && typeof h.oud === "object");
}

function vroegerTitel(v, soort) {
  if (soort === "circuit") return circuitTitel(tekst(v.circuit), tekst(v.layout));
  return tekst(v.naam);
}

// 'voorheen: Formula Classic Gen3 Model1' (nieuwste oude naam), of ""
function voorheenTekst(item, soort) {
  const nu = norm(soort === "circuit" ? circuitTitel(item.circuit, item.layout) : item.naam);
  for (const h of [...eerderLijst(item)].reverse()) {
    const oud = vroegerTitel(h.oud, soort);
    if (oud && norm(oud) !== nu) return "voorheen: " + oud;
  }
  return "";
}

// Blok VROEGER, nieuwste bovenaan: datum, oud (doorgestreept) → nieuw (bron)
function vroegerHTML(item, soort) {
  const regels = [...eerderLijst(item)].reverse().map((h) => {
    const oud = h.oud, nieuw = h.nieuw || {};
    let a, b;
    if (soort === "circuit") {
      a = vroegerTitel(oud, soort); b = vroegerTitel(nieuw, soort);
    } else {
      const delen = (v, o) => [tekst(v.naam), (tekst(v.klasse) !== tekst(o.klasse)) ? `klasse ${tekst(v.klasse) || "-"}` : ""].filter(Boolean).join("  ·  ");
      a = delen(oud, nieuw); b = delen(nieuw, oud);
    }
    return `<div class="vroeger-regel"><span class="vr-datum">${esc(datumKort(h.datum))}</span>
      <span class="vr-oud">${esc(a)}</span><span class="vr-pijl">→</span><span class="vr-nieuw">${esc(b)}</span>${tekst(h.bron) ? `<span class="vr-bron">(${esc(h.bron)})</span>` : ""}</div>`;
  }).join("");
  return regels ? `<div class="kopje">VROEGER</div><div class="vroeger">${regels}</div>` : "";
}

// ---------- Knoppen en randen in vlagkleuren (pc 2.0zzb/2.0zzc) ----------
// thema.knoppen === "rand": donker glas met een rand in de vlagkleuren,
// gekozen = hele knop in de vlag (iets gedempt met de paneelkleur).
// thema.knop_vlag = andere kleuren voor de knoppen dan voor de titel.
function zetRanden(thema) {
  const r = document.documentElement.style;
  const ok = (k) => /^#[0-9a-f]{6}$/i.test(k || "");
  const kleuren = (thema && thema.knoppen === "rand")
    ? (Array.isArray(thema.knop_vlag) && thema.knop_vlag.length > 1 ? thema.knop_vlag : thema.vlag || []).filter(ok)
    : [];
  document.body.classList.toggle("randen", kleuren.length > 1);
  if (kleuren.length < 2) return;
  const paneel = ok(thema.paneel) ? thema.paneel : "#0E0C10";
  const vul = Math.max(0, Math.min(0.9, Number(thema.vul_fel ?? 0.26)));
  const verloop = (pct) => `linear-gradient(90deg, ${kleuren.map((k) => `color-mix(in srgb, ${k} ${pct}%, ${paneel})`).join(", ")})`;
  r.setProperty("--rand-vlag", `linear-gradient(90deg, ${kleuren.join(", ")})`);
  r.setProperty("--rand-vlag-v", `linear-gradient(180deg, ${kleuren.join(", ")})`);
  r.setProperty("--rand-vlag-zacht", verloop(65));
  r.setProperty("--vul-vlag", verloop(Math.round((1 - vul) * 100)));
  const zacht = Math.max(0, Math.min(0.9, Number(thema.vul_hover ?? 0.55)));
  r.setProperty("--vul-vlag-zacht", verloop(Math.round((1 - zacht) * 55)));
  // Tekst op een felle vulling: donker als de vlag veel wit heeft
  const licht = kleuren.filter((k) => {
    const n = parseInt(k.slice(1), 16);
    return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 200;
  }).length;
  r.setProperty("--vul-tekst", licht >= kleuren.length / 3 ? "#0B0B10" : "#FFFFFF");
}
