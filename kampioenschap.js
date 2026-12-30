/* ============================================================
   KAMPIOENSCHAPPEN (pc-app 1.2ax, companion 1.2-dev.6)
   ============================================================
   Je kampioenschappen uit Project 37 bekijken: de rondes (met hun
   uitslag) en de klassementen. Een crossover-kampioenschap krijgt
   game-labels (FM5, FM6...) en ✕ waar een auto een ronde niet kon
   rijden. Alles is op de pc al uitgerekend; hier alleen tekenen.
   Routes:  #/kamp                       alle kampioenschappen
            #/k/<id>/rondes              de rondes
            #/k/<id>/rondes/<n>          uitslag van ronde n
            #/k/<id>/stand[/<i>]         klassement i (0 = algemeen)
   ============================================================ */
"use strict";

function kampen(d) { return Array.isArray(d && d.kampioenschappen) ? d.kampioenschappen : []; }
function kamp(id) { return kampen(staat.data).find((k) => String(k.id) === String(id)); }

function kampRoute(delen) {
  if (delen[0] === "kamp") return { scherm: "kampen" };
  if (delen[0] === "k" && delen[1]) {
    const tab = delen[2] === "stand" ? "stand" : "rondes";
    return { scherm: "kamp", id: delen[1], tab, item: delen[3] ?? null };
  }
  return null;
}

// Labeltjes in de kleur van de game (zelfde volgorde als op de pc)
function kLabels(k, korte) {
  const volgorde = (k.crossover || []).map((g) => g.kort);
  return (korte || []).map((t) => `<span class="xlabel x${Math.max(0, volgorde.indexOf(t)) % 6}">${esc(t)}</span>`).join("");
}
const kAlle = (k) => kLabels(k, (k.crossover || []).map((g) => g.kort));
const isX = (k) => (k.crossover || []).length > 0;

function kSub(k) {
  return `${isX(k) ? kAlle(k) : esc(k.game_naam)} · ${meervoud(k.grid, "auto", "auto's")} · ${k.rondes_klaar} van ${k.rondes.length} rondes`;
}

// ---------- Banner op home ----------
function kampBanner(d) {
  const lijst = kampen(d).filter((k) => !k.gearchiveerd);
  if (!lijst.length) return "";
  const k = lijst[0];
  const doel = lijst.length === 1 ? pad("k", k.id, "rondes") : "#/kamp";
  const sub = lijst.length === 1 ? `${k.naam} · ${k.rondes_klaar} van ${k.rondes.length} rondes`
    : `${meervoud(lijst.length, "kampioenschap", "kampioenschappen")} · nieuwste: ${k.naam}`;
  return `<button class="carriere-banner kamp-banner" data-ga="${esc(doel)}">
    <span class="kb-beker">${ICOON.beker}</span>
    <span class="wb-tekst"><b>KAMPIOENSCHAP</b><small>${esc(sub)}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

// ---------- Alle kampioenschappen ----------
function tekenKampen() {
  const alle = kampen(staat.data);
  const actief = alle.filter((k) => !k.gearchiveerd);
  const archief = alle.filter((k) => k.gearchiveerd);
  const rij = (k) => `
    <button class="rij" data-ga="${esc(pad("k", k.id, "rondes"))}" style="grid-template-columns:1fr auto">
      <div><div class="naam">${esc(k.naam)} ${isX(k) ? '<span class="xchip klein">⇄ CROSSOVER</span>' : ""}</div>
        <div class="sub">${kSub(k)}</div>
        <div class="voortgang"><i style="width:${k.rondes.length ? Math.round(100 * k.rondes_klaar / k.rondes.length) : 0}%"></i></div></div>
      <div class="rechts" style="flex-direction:column;align-items:flex-end;gap:2px">
        ${k.kampioen ? `<span class="k-kampioen">🏆 ${esc(k.kampioen.naam)}</span>` : `<span>${esc(k.status)}</span>`}
      </div>
    </button>`;
  app.innerHTML = `${kop("Kampioenschap", "Je kampioenschappen", `<button class="icoonknop" data-ga="#/" aria-label="Terug naar games">${ICOON.terug}</button>`)}
  <main>
    <div class="paneel lijst">${actief.length ? actief.map(rij).join("") : `<div class="leegtekst">Geen actieve kampioenschappen.</div>`}</div>
    ${archief.length ? `<div class="k-kop2">ARCHIEF</div><div class="paneel lijst">${archief.map(rij).join("")}</div>` : ""}
  </main>`;
  window.scrollTo(0, staat.scroll.kampen || 0);
}

// ---------- Eén kampioenschap ----------
function tekenKamp(r) {
  const k = kamp(r.id);
  const terugDoel = kampen(staat.data).length > 1 ? "#/kamp" : "#/";
  if (!k) { ga(terugDoel, true); return; }
  if (r.tab === "rondes" && r.item !== null) return tekenKampRonde(k, Number(r.item));
  const kopSub = isX(k) ? "Crossover" : k.game_naam;
  const tabs = [["rondes", "Rondes"], ["stand", "Stand"]];
  const inhoud = r.tab === "stand" ? kStand(k, Number(r.item) || 0) : kRondes(k);
  app.innerHTML = `${kop(k.naam, kopSub, `<button class="icoonknop" data-ga="${esc(terugDoel)}" aria-label="Terug">${ICOON.terug}</button>`)}
  <main class="kamp">
    <div class="k-info">${isX(k) ? `<span class="xchip klein">⇄ CROSSOVER</span>${kAlle(k)} · ` : ""}${meervoud(k.grid, "auto", "auto's")} · ${k.rondes_klaar} van ${k.rondes.length} rondes klaar · punten ${esc(k.punten_naam)}${k.schrappen ? ` · slechtste ${k.schrappen} geschrapt` : ""}</div>
    ${k.kampioen ? `<div class="paneel k-kampioenblok"><span class="k-beker">🏆</span><div><div class="k-klein">KAMPIOEN</div><div class="k-groot">${esc(k.kampioen.naam)}</div>${k.kampioen.punten != null ? `<div class="sub">${esc(k.kampioen.punten)} punten</div>` : ""}</div></div>` : ""}
    <nav class="tabs">${tabs.map(([t, n]) => `<button class="tab ${t === r.tab ? "actief" : ""}" data-ga="${esc(pad("k", k.id, t))}">${n}</button>`).join("")}</nav>
    ${inhoud}
  </main>`;
  window.scrollTo(0, staat.scroll[`k|${k.id}|${r.tab}`] || 0);
}

function kRondes(k) {
  if (!k.rondes.length) return `<div class="paneel"><div class="leegtekst">Er zijn nog geen rondes.</div></div>`;
  const volgende = k.rondes.find((x) => !x.klaar);
  return `<div class="paneel lijst">${k.rondes.map((x, i) => {
    const stand = x.klaar ? `<span class="k-klaar">✓ ${x.totaal}/${x.totaal}</span>`
      : x.gereden ? `<span>${x.gereden}/${x.totaal} gereden</span>` : `<span>nog rijden</span>`;
    const extra = [x.dubbel ? "×2" : "", x.qualy ? "🏁 qualy" : ""].filter(Boolean).join(" · ");
    return `<button class="rij k-ronde ${x === volgende ? "volgende" : ""}" data-ga="${esc(pad("k", k.id, "rondes", i))}">
      <div class="k-nr">${x.nr}</div>
      <div><div class="naam">${esc(x.titel)} ${kLabels(k, x.games)}</div>
        <div class="sub">${x.winnaar ? `winnaar: ${esc(x.winnaar)}` : x === volgende ? "volgende ronde" : ""}${extra ? `${x.winnaar || x === volgende ? " · " : ""}${extra}` : ""}${x.kan_niet.length ? ` · ✕ ${x.kan_niet.length} kan niet` : ""}</div></div>
      <div class="rechts">${stand}</div>
    </button>`;
  }).join("")}</div>
  ${isX(k) ? `<p class="k-uitleg">Labels = in welke games je die ronde kunt rijden. Een auto die niet in die games zit, krijgt daar ✕ en 0 punten.</p>` : ""}`;
}

function tekenKampRonde(k, n) {
  const x = k.rondes[n];
  if (!x) { ga(pad("k", k.id, "rondes"), true); return; }
  const rijen = x.uitslag.map((u) => `
    <div class="lb-rij ${x.klaar && u.pos >= 1 && u.pos <= 3 ? `podium p${u.pos}` : ""}" style="grid-template-columns:36px 1fr auto">
      <div class="k-pos">${u.pos}</div>
      <div><div class="auto">${esc(u.naam)} ${u.game ? kLabels(k, [u.game]) : ""}</div><div class="sub">${esc(u.tijd)}</div></div>
      <div class="k-pt">${u.punten != null ? `${u.punten} pt` : ""}</div>
    </div>`).join("");
  const status = x.klaar ? "Klaar: de punten tellen mee."
    : `${x.gereden} van ${x.totaal} gereden. Voorlopig: de punten tellen pas als iedereen een tijd heeft.`;
  app.innerHTML = `${kop(`R${x.nr} · ${x.titel}`, k.naam, `<button class="icoonknop" data-ga="${esc(pad("k", k.id, "rondes"))}" aria-label="Terug">${ICOON.terug}</button>`)}
  <main class="kamp">
    <div class="k-info">${kLabels(k, x.games)}${x.games.length ? " · " : ""}${esc(status)}${x.dubbel ? " · dubbele punten" : ""}</div>
    <div class="paneel lijst">${rijen || `<div class="leegtekst">Nog geen tijden in deze ronde.</div>`}</div>
    ${x.kan_niet.length ? `<p class="k-uitleg">✕ Kan hier niet rijden (0 punten): ${esc(x.kan_niet.join(", "))}</p>` : ""}
  </main>`;
  window.scrollTo(0, 0);
}

function kStand(k, i) {
  const views = k.klassementen || [];
  const v = views[i] || views[0];
  if (!v) return "";
  const keuze = views.length > 1 ? `<div class="schakel k-views">${views.map((w, j) => `<button class="${w === v ? "aan" : ""}" data-ga="${esc(pad("k", k.id, "stand", j))}">${esc(w.naam)}</button>`).join("")}</div>` : "";
  const nR = k.rondes.length;
  const kopR = Array.from({ length: nR }, (_, j) => `<th>R${j + 1}</th>`).join("");
  const rijen = v.rijen.map((r) => `<tr>
      <td class="pos ${r.pos && r.pos <= 3 ? "top" : ""}">${r.pos ?? "–"}</td>
      <td class="naam">${esc(r.naam)} ${kLabels(k, r.games)}${v.soort === "auto" && r.groep && v.sleutel === "algemeen" && views.some((w) => w.sleutel.startsWith("groep:")) ? `<div class="sub">${esc(r.groep)}</div>` : ""}</td>
      <td class="tot">${r.punten}</td>
      ${r.cellen.map(([t, s]) => `<td class="c ${s}">${esc(t)}</td>`).join("")}
    </tr>`).join("");
  return `${keuze}
  <div class="paneel k-tabelvak"><table class="k-tabel">
    <thead><tr><th>Pos</th><th class="naam">${v.soort === "merk" ? "Merk" : "Auto"}</th><th>Pt</th>${kopR}</tr></thead>
    <tbody>${rijen}</tbody></table></div>
  <p class="k-uitleg">P3 in grijs = voorlopig (ronde nog niet compleet)${k.schrappen ? " · (18) = geschrapt" : ""}${isX(k) ? " · ✕ = kon die ronde niet rijden, 0 punten" : ""}</p>`;
}
