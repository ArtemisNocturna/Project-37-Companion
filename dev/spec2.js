/* ============================================================
   SPEC II (pc-app 2.0, companion 2.0-dev)
   ============================================================
   - Achtergrond: de hoofdmenu-achtergrond van de pc, overal achter
     de app. Telefoon (staand): bijgesneden rond het focuspunt dat
     de pc meegeeft (automatisch gevonden of zelf gekozen).
   - Thema met vlag (Puntenwinkel): titel en lijnen in vlagkleuren.
   - Extra autogegevens (pc 2.0zd): Techniek, Hulpmiddelen,
     Race-opties, Banden.
   - Trofeeën (#/trofeeen) en Uitdagingen (#/uitdagingen).
   Gebruikt de hulpjes uit app.js; wordt eerder geladen.
   ============================================================ */
"use strict";

// ---------- Achtergrond ----------
async function zetAchtergrond(data) {
  let laag = document.getElementById("bg");
  if (!laag) {
    laag = document.createElement("div");
    laag.id = "bg";
    laag.setAttribute("aria-hidden", "true");
    document.body.prepend(laag);
  }
  // Meer achtergronden (pc 2.0ze): ze wisselen af, net als op de pc:
  // elke keer dat je de app opent een andere.
  const lijst = (data && Array.isArray(data.achtergronden) ? data.achtergronden : []).filter((x) => x && x.plaatje);
  let a = null;
  if (lijst.length) {
    const vorige = bewaard("p37_bg", -1);
    const i = lijst.length > 1 ? (vorige + 1) % lijst.length : 0;
    bewaar("p37_bg", i);
    a = lijst[i];
  }
  const url = a ? await plaatjeURL(a.plaatje) : null;
  document.body.classList.toggle("met-bg", !!url);
  if (!url) { laag.style.backgroundImage = ""; return; }
  laag.style.backgroundImage = `url("${url}")`;
  const img = new Image();
  img.onload = () => { bgMaat = [img.naturalWidth, img.naturalHeight]; bgFocus = Array.isArray(a.focus) ? a.focus : [0.5, 0.5]; zetBgPlek(); };
  img.src = url;
}

// focus = [x, y] tussen 0 en 1: dat punt komt zo veel mogelijk in het
// midden van het scherm (cover-bijsnijden, dus alleen links-rechts of
// boven-onder schuift).
let bgMaat = null, bgFocus = [0.5, 0.5];
function zetBgPlek() {
  if (!bgMaat) return;
  const vw = window.innerWidth, vh = window.innerHeight;
  const schaal = Math.max(vw / bgMaat[0], vh / bgMaat[1]);
  const as = (f, img, scherm) => {
    const groot = img * schaal;
    if (groot - scherm < 1) return 50;
    const p = (f * groot - scherm / 2) / (groot - scherm);
    return Math.round(Math.min(1, Math.max(0, p)) * 1000) / 10;
  };
  const r = document.documentElement.style;
  r.setProperty("--bg-x", `${as(bgFocus[0], bgMaat[0], vw)}%`);
  r.setProperty("--bg-y", `${as(bgFocus[1], bgMaat[1], vh)}%`);
}
window.addEventListener("resize", zetBgPlek);

// ---------- Thema met vlag ----------
function zetVlag(thema) {
  const r = document.documentElement.style;
  const vlag = thema && Array.isArray(thema.vlag) ? thema.vlag.filter((k) => /^#[0-9a-f]{6}$/i.test(k)) : [];
  document.body.classList.toggle("vlag", vlag.length > 1);
  document.body.classList.toggle("vlag-beweegt", vlag.length > 1 && !!thema.beweegt);
  if (vlag.length < 2) return;
  const n = vlag.length;
  // Harde banen, net als de vlag
  const banen = vlag.map((k, i) => `${k} ${(i / n * 100).toFixed(2)}% ${((i + 1) / n * 100).toFixed(2)}%`).join(", ");
  const richting = thema.vlag_richting === "h" ? "180deg" : "90deg";
  r.setProperty("--vlag", `linear-gradient(${richting}, ${banen})`);
  r.setProperty("--vlag-lijn", `linear-gradient(90deg, ${vlag.join(", ")})`);
}

// ---------- Extra autogegevens (pc 2.0zd) ----------
const AUTO_EXTRA = [
  ["techniek", "TECHNIEK", [["sperdifferentieel", "Sperdifferentieel"], ["tank", "Tank"]]],
  ["hulpmiddelen", "HULPMIDDELEN", [["tractiecontrole", "Traction control"], ["abs", "ABS"],
    ["stabiliteitscontrole", "Stability control"], ["auto_schakelen", "Auto-schakelen"], ["auto_blip", "Auto-blip"],
    ["shift_cut", "Shift cut"], ["stuurbekrachtiging", "Stuurbekrachtiging"]]],
  ["race", "RACE-OPTIES", [["boost", "Boost instellen"], ["brake_balance", "Brake balance aan boord"],
    ["stabilisatorstang", "Stabilisatorstang aan boord"], ["ers", "ERS"], ["drs", "DRS"],
    ["push_to_pass", "Push-to-pass"], ["bandenwarmers", "Bandenwarmers"], ["koplampen", "Koplampen"]]],
  ["banden", "BANDEN", [["banden", "Bandencompounds"]]],
];

function autoExtrasHTML(a) {
  const blokken = [];
  for (const [soort, titel, velden] of AUTO_EXTRA) {
    const gevuld = velden.filter(([k]) => tekst(a[k]));
    if (!gevuld.length) continue;
    let inhoud;
    if (soort === "techniek") {
      inhoud = `<dl class="gegevens">${gevuld.map(([k, t]) => `<dt>${t}</dt><dd>${esc(a[k])}</dd>`).join("")}</dl>`;
    } else if (soort === "banden") {
      const lijst = String(a.banden).split(/[,;/]\s*/).map((x) => x.trim()).filter(Boolean);
      inhoud = `<div class="xchips">${lijst.map((b) => `<span class="xchip-b">${esc(b)}</span>`).join("")}</div>`;
    } else {
      inhoud = `<div class="xchips">${gevuld.map(([k, t]) => {
        const v = String(a[k]).trim();
        const ja = /^ja$/i.test(v), nee = /^nee$/i.test(v);
        return `<span class="xchip-b ${ja ? "ja" : nee ? "nee" : ""}">${ja ? "✓ " : nee ? "✕ " : ""}${esc(t)}${!ja && !nee ? `: ${esc(v)}` : ""}</span>`;
      }).join("")}</div>`;
    }
    blokken.push(`<div class="kopje">${titel}</div>${inhoud}`);
  }
  return blokken.join("");
}

// ---------- Iconen (2.0-dev.2, Ruby koos medaille A en kalender B) ----------
const MEDAILLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3l3 6M16 3l-3 6M6 3h4M14 3h4"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.2l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 14.3l2-.3z" fill="currentColor"/></svg>';
const KALENDER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M9 15l2 2 4-4"/></svg>';

// ---------- Trofeeën ----------
const TIER = { brons: ["Brons", "#D08A4E"], zilver: ["Zilver", "#CBD5E1"], goud: ["Goud", "#FBBF24"], platina: ["Platina", "#A5F3FC"] };

function trofeeData(d) { return d && d.trofeeen && Array.isArray(d.trofeeen.groepen) ? d.trofeeen : null; }

function bekerSVG(tier, geheim = false) {
  const k = (TIER[tier] || TIER.brons)[1];
  return `<span class="tbeker t-${esc(tier)}" style="--tk:${k}">${geheim ? "?" : MEDAILLE}</span>`;
}

function trofeeBanner(d) {
  const t = trofeeData(d);
  if (!t) return "";
  const tel = t.telling || {};
  const chips = ["platina", "goud", "zilver", "brons"].map((k) => `<span class="tb-tel" style="--tk:${TIER[k][1]}">${tel[k] || 0}</span>`).join("");
  return `<button class="carriere-banner trofee-banner" data-ga="#/trofeeen">
    <span class="kb-beker">${MEDAILLE}</span>
    <span class="wb-tekst"><b>TROFEEËN</b><small>Niveau ${esc(t.niveau?.nummer ?? 1)} · ${esc(tel.behaald || 0)} van ${esc(tel.totaal || 0)} · ${chips}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

function trofeeKaart(x) {
  const behaald = !!x.behaald;
  const geheim = x.geheim && !behaald;
  const pct = x.doel ? Math.min(100, Math.round((x.waarde || 0) / x.doel * 100)) : (behaald ? 100 : 0);
  return `<div class="tkaart ${behaald ? "behaald" : ""}">
    ${bekerSVG(x.tier, geheim)}
    <div class="tk-tekst">
      <div class="naam">${geheim ? "???" : esc(x.naam)}</div>
      <div class="sub">${geheim ? "Geheime trofee" : esc(x.uitleg || "")}</div>
      ${behaald ? `<div class="tk-datum">Behaald ${esc(datumTekst(x.behaald))}</div>`
        : geheim ? "" : `<div class="balkje"><span style="width:${pct}%"></span></div><div class="tk-datum">${esc(x.waarde || 0)} / ${esc(x.doel || 0)}${x.eenheid ? " " + esc(x.eenheid) : ""}</div>`}
    </div>
    <span class="tk-punten">${esc(x.punten || 0)}</span>
  </div>`;
}

function tekenTrofeeen(r) {
  const t = trofeeData(staat.data);
  if (!t) return tekenHome();
  const f = staat.trofeeFilter || (staat.trofeeFilter = { groep: t.groepen[0]?.key, toon: "alle" });
  const groep = t.groepen.find((g) => g.key === f.groep) || t.groepen[0];
  const filt = { alle: () => true, behaald: (x) => x.behaald, niet: (x) => !x.behaald,
    bijna: (x) => !x.behaald && x.doel && (x.waarde || 0) / x.doel >= 0.6 };
  const items = (groep?.items || []).filter(filt[f.toon]);
  const tel = t.telling || {};
  const niv = t.niveau || {};
  const pct = niv.nodig ? Math.round((niv.in_niveau || 0) / niv.nodig * 100) : 100;
  const knop = (veld, v, txt) => `<button class="${f[veld] === v ? "aan" : ""}" data-tf="${veld}" data-v="${esc(v)}">${txt}</button>`;
  app.innerHTML = `${kop("Trofeeën", "", `<button class="icoonknop" data-ga="#/" aria-label="Terug">${ICOON.terug}</button>`)}
  <main>
    <div class="paneel tniveau">
      <div class="tn-niv"><small>NIVEAU</small><b>${esc(niv.nummer ?? 1)}</b></div>
      <div class="tn-midden">
        <div class="balkje groot"><span style="width:${pct}%"></span></div>
        <div class="sub">${esc(niv.verdiend || 0)} punten verdiend${niv.nodig ? ` · nog ${esc(niv.nodig - (niv.in_niveau || 0))} tot niveau ${esc((niv.nummer ?? 1) + 1)}` : ""}</div>
      </div>
      <div class="tn-saldo"><small>SALDO</small><b>${esc(t.saldo ?? 0)}</b></div>
      <div class="tn-tel">${["platina", "goud", "zilver", "brons"].map((k) => `<span style="--tk:${TIER[k][1]}">${bekerSVG(k)}${tel[k] || 0} <small>${TIER[k][0]}</small></span>`).join("")}</div>
    </div>
    <div class="schakel scrolbaar">${t.groepen.map((g) => knop("groep", g.key, `${esc(g.naam)} <span class="tel">${g.items.filter((x) => x.behaald).length}/${g.items.length}</span>`)).join("")}</div>
    <div class="schakel">${knop("toon", "alle", "Alles")}${knop("toon", "behaald", "Behaald")}${knop("toon", "niet", "Nog niet")}${knop("toon", "bijna", "Bijna")}</div>
    <div class="tkaarten">${items.length ? items.map(trofeeKaart).join("") : `<div class="leegtekst">Niets in deze lijst.</div>`}</div>
  </main>`;
  for (const b of app.querySelectorAll("[data-tf]")) b.addEventListener("click", () => { f[b.dataset.tf] = b.dataset.v; tekenTrofeeen(r); });
  window.scrollTo(0, 0);
}

// ---------- Uitdagingen ----------
function uitdagingData(d) { return d && d.uitdagingen && (d.uitdagingen.dag || d.uitdagingen.week) ? d.uitdagingen : null; }

function uitdagingBanner(d) {
  const u = uitdagingData(d);
  if (!u) return "";
  const alle = (u.dag?.games || []).flatMap((g) => g.items);
  const klaar = alle.filter((x) => x.gehaald).length;
  const dubbel = u.dag?.dubbel;
  return `<button class="carriere-banner uitdaging-banner${dubbel ? " dubbel" : ""}" data-ga="#/uitdagingen">
    <span class="kb-beker ub-icoon">${KALENDER}${dubbel ? '<span class="ub-2x">2×</span>' : ""}</span>
    <span class="wb-tekst"><b>UITDAGINGEN</b><small>${dubbel ? `${esc(u.dag.naam || "Speciale dag")}: dubbele punten · ` : ""}vandaag ${klaar} van ${alle.length} gehaald</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

function uitdagingRij(x) {
  const pct = x.doel ? Math.min(100, Math.round((x.waarde || 0) / x.doel * 100)) : 0;
  return `<div class="urij ${x.gehaald ? "gehaald" : ""}">
    <span class="u-vink">${x.gehaald ? "✓" : ""}</span>
    <div class="u-tekst"><div class="naam">${x.icoon ? `<span class="u-icoon">${esc(x.icoon)}</span> ` : ""}${esc(x.tekst)}</div>
      ${x.detail ? `<div class="sub">${esc(x.detail)}</div>` : ""}
      ${x.gehaald ? "" : `<div class="balkje"><span style="width:${pct}%"></span></div>`}</div>
    <span class="tk-punten">+${esc(x.punten || 0)}</span>
  </div>`;
}

function tekenUitdagingen() {
  const u = uitdagingData(staat.data);
  if (!u) return tekenHome();
  const tab = staat.uTab || "dag";
  const p = u[tab] || { games: [] };
  const gameVan = (id) => staat.data.games.find((g) => String(g.id) === String(id));
  app.innerHTML = `${kop("Uitdagingen", `Stand van ${datumTekst(staat.data.gemaakt)}`, `<button class="icoonknop" data-ga="#/" aria-label="Terug">${ICOON.terug}</button>`)}
  <main>
    ${p.dubbel ? `<div class="u-dubbel">2× ${esc(p.naam || "Speciale dag")}: dubbele uitdagingen en punten</div>` : ""}
    <div class="schakel"><button class="${tab === "dag" ? "aan" : ""}" data-ut="dag">Vandaag</button><button class="${tab === "week" ? "aan" : ""}" data-ut="week">Deze week</button></div>
    <div class="sub u-eind">${p.eind ? `Nieuwe uitdagingen ${esc(datumTekst(p.eind))}` : ""} · saldo ${esc(u.saldo ?? staat.data.trofeeen?.saldo ?? 0)} punten</div>
    ${p.games.map((gg) => { const g = gameVan(gg.game_id); return `<section class="paneel ugame">
      <div class="ug-kop">${g ? gameChip(g) : `<b>${esc(gg.naam || "")}</b>`}<span class="sub">${gg.items.filter((x) => x.gehaald).length} van ${gg.items.length}</span></div>
      ${gg.items.map(uitdagingRij).join("")}
    </section>`; }).join("") || `<div class="leegtekst">Geen uitdagingen in deze export.</div>`}
  </main>`;
  activeerPlaatjes(app);
  for (const b of app.querySelectorAll("[data-ut]")) b.addEventListener("click", () => { staat.uTab = b.dataset.ut; tekenUitdagingen(); });
  window.scrollTo(0, 0);
}
