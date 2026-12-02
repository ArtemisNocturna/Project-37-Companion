/* ============================================================
   CARRIÈRE (pc-app 1.2au, companion 1.2-dev.5)
   ============================================================
   Je carrières uit Project 37 bekijken: overzicht, uitslagen,
   seizoen, trofeekast en garage. Alleen bekijken.
   Routes:  #/carriere                    alle carrières
            #/c/<id>/<tab>                 een carrière (tab: overzicht,
                                           uitslagen, seizoen, kast, garage)
            #/c/<id>/uitslagen/<n>         één uitslag
            #/c/<id>/kast/<n>              één beker
   Gebruikt de hulpjes uit app.js (esc, kop, pad, ICOON, ...); dit
   bestand wordt eerder geladen, de functies worden pas later
   aangeroepen.
   ============================================================ */
"use strict";

const C_TABS = [["overzicht", "Overzicht"], ["uitslagen", "Uitslagen"], ["seizoen", "Seizoen"], ["kast", "Trofeekast"], ["garage", "Garage"]];
const LIC_KLEUR = { rookie: "#A1A1AA", club: "#22D3EE", pro: "#A855F7", elite: "#F472B6", legende: "#FBBF24" };

const geld = (n) => "€ " + Math.round(Number(n) || 0).toLocaleString("nl-NL");
const kGeld = (n) => {
  n = Number(n) || 0;
  if (n >= 1000) return "€ " + (n / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + "k";
  return geld(n);
};

function carrieres(d) { return Array.isArray(d && d.carrieres) ? d.carrieres : []; }
function carriere(id) { return carrieres(staat.data).find((c) => String(c.id) === String(id)); }

function carriereRoute(delen) {
  if (delen[0] === "carriere") return { scherm: "carrieres" };
  if (delen[0] === "c" && delen[1]) {
    const tab = C_TABS.some(([k]) => k === delen[2]) ? delen[2] : "overzicht";
    return { scherm: "carriere", id: delen[1], tab, item: delen[3] ?? null };
  }
  return null;
}

function helmHTML(c, klasse = "c-helm") {
  return c.helm_plaatje
    ? `<div class="${klasse}" data-img="${esc(c.helm_plaatje)}"></div>`
    : `<div class="${klasse} leeg">${ICOON.beker}</div>`;
}

function licChip(c) {
  const l = c.licentie || {};
  return `<span class="c-lic" style="--lk:${LIC_KLEUR[l.sleutel] || "#A1A1AA"}">${esc((l.naam || "").toUpperCase())}-LICENTIE</span>`;
}

// ---------- Banner op home ----------
function carriereBanner(d) {
  const lijst = carrieres(d);
  if (!lijst.length) return "";
  const c = lijst[0];
  const doel = lijst.length === 1 ? pad("c", c.id, "overzicht") : "#/carriere";
  const sub = lijst.length === 1
    ? `${c.naam} · ${c.licentie?.naam || ""} · ${c.game_naam || ""}`
    : `${meervoud(lijst.length, "coureur", "coureurs")} · laatst: ${c.naam}`;
  return `<button class="carriere-banner" data-ga="${esc(doel)}">
    ${helmHTML(c, "cb-helm")}
    <span class="wb-tekst"><b>CARRIÈRE</b><small>${esc(sub)}</small></span>
    <span class="wb-pijl">›</span>
  </button>`;
}

// ---------- Alle carrières ----------
function tekenCarrieres() {
  const lijst = carrieres(staat.data);
  const terug = `<button class="icoonknop" data-ga="#/" aria-label="Terug naar games">${ICOON.terug}</button>`;
  app.innerHTML = `${kop("Carrière", "Je coureurs", terug)}
  <main><div class="c-saves">${lijst.length ? lijst.map((c) => `
    <button class="c-save ${c.gestopt ? "eregalerij" : ""}" data-ga="${esc(pad("c", c.id, "overzicht"))}">
      ${helmHTML(c)}
      <div class="c-save-tekst">
        <div class="c-nummer" style="color:${esc(helmKleur(c))}">#${esc(c.nummer)}</div>
        <div class="naam">${esc(c.naam)}</div>
        <div class="sub">${esc(c.game_naam || "")} · seizoen ${esc(c.seizoen_nr)} · ${meervoud(c.uitslagen.length, "race", "races")}</div>
        <div>${c.gestopt ? `<span class="label goud">AFGESLOTEN · EREGALERIJ</span>` : c.game_over ? `<span class="label">GAME OVER</span>` : licChip(c)}</div>
      </div>
    </button>`).join("") : `<div class="leegtekst">Nog geen carrière. Begin er een in Project 37 op de pc.</div>`}</div></main>`;
  activeerPlaatjes(app);
  window.scrollTo(0, 0);
}

function helmKleur(c) {
  const h = c.helm || {};
  let k = h.kleur1 || "#F0ABFC";
  if (String(k).toUpperCase() === "#111111") k = h.kleur2 || "#F0ABFC";
  return /^#[0-9a-f]{6}$/i.test(k) ? k : "#F0ABFC";
}

// ---------- Eén carrière ----------
function tekenCarriere(r) {
  const c = carriere(r.id);
  const terugDoel = carrieres(staat.data).length > 1 ? "#/carriere" : "#/";
  if (!c) { ga(terugDoel, true); return; }
  // Detail (uitslag of beker): eigen scherm met terug naar de lijst
  if (r.item !== null && (r.tab === "uitslagen" || r.tab === "kast")) {
    const html = r.tab === "uitslagen" ? uitslagDetail(c, Number(r.item)) : bekerDetail(c, Number(r.item));
    app.innerHTML = `${kop(c.naam, "", `<button class="icoonknop" data-ga="${esc(pad("c", c.id, r.tab))}" aria-label="Terug">${ICOON.terug}</button>`)}
      <main class="carriere">${html}</main>`;
    window.scrollTo(0, 0);
    return;
  }
  const inhoud = { overzicht: cOverzicht, uitslagen: cUitslagen, seizoen: cSeizoen, kast: cKast, garage: cGarage }[r.tab](c);
  app.innerHTML = `${kop(c.naam, c.gestopt ? "Eregalerij" : c.game_naam || "", `<button class="icoonknop" data-ga="${esc(terugDoel)}" aria-label="Terug">${ICOON.terug}</button>`)}
  <main class="carriere">
    <nav class="tabs">${C_TABS.map(([k, t]) => `<button class="tab ${k === r.tab ? "actief" : ""}" data-ga="${esc(pad("c", c.id, k))}">${t}</button>`).join("")}</nav>
    ${inhoud}
  </main>`;
  activeerPlaatjes(app);
  const key = `c|${c.id}|${r.tab}`;
  window.scrollTo(0, staat.scroll[key] || 0);
}

function kpi(label, waarde, kleur = "") {
  return `<div class="c-kpi"><div class="k-label">${esc(label)}</div><div class="k-waarde" ${kleur ? `style="color:${kleur}"` : ""}>${esc(waarde)}</div></div>`;
}

function cOverzicht(c) {
  const l = c.licentie || {};
  const a = c.aartsrivaal;
  const score = a ? a.onderling : [0, 0];
  const st = c.trofeekast?.cijfers || {};
  const stopped = c.gestopt;
  const fenna = (c.advies || []).map(([i, t]) => `<div class="c-advies"><span>${esc(i)}</span><span>${esc(t)}</span></div>`).join("");
  const nieuws = (c.nieuws || [])[0];
  return `
  <section class="paneel c-hero ${stopped ? "eregalerij" : ""}">
    ${helmHTML(c)}
    <div class="c-hero-tekst">
      <div class="c-nummer" style="color:${esc(helmKleur(c))}">#${esc(c.nummer)}</div>
      <div class="c-naam">${esc(c.naam)}</div>
      <div class="sub">${esc(c.land)} · ${esc(c.leeftijd)} jaar (${esc(c.fase)})${c.stijl ? ` · ${esc(c.stijl)}` : ""}</div>
      <div class="c-chips">${licChip(c)}${c.merk ? `<span class="sub">lievelingsmerk: ${esc(c.merk)}</span>` : ""}</div>
    </div>
  </section>
  ${stopped ? `<section class="paneel c-blok goudrand"><div class="c-kop">🏁 EREGALERIJ</div>
    <p>Carrière afgesloten${stopped.soort === "toernee" ? " met een afscheidstoernee" : ""}${stopped.leeftijd ? ` op ${esc(stopped.leeftijd)}-jarige leeftijd` : ""}, na ${meervoud(stopped.seizoenen || 0, "seizoen", "seizoenen")}.</p></section>` : ""}
  <section class="paneel c-blok">
    <div class="sub">${l.volgende ? `Reputatie ${esc((l.reputatie || 0).toLocaleString("nl-NL"))} · nog ${esc((l.nog || 0).toLocaleString("nl-NL"))} tot ${esc(l.volgende)}` : `Reputatie ${esc((l.reputatie || 0).toLocaleString("nl-NL"))} · hoogste licentie`}</div>
    <div class="c-balk"><span style="width:${Math.round((l.fractie || 0) * 100)}%"></span></div>
    <div class="c-kpis">
      ${kpi("GELD", geld(c.geld), "#86efac")}
      ${kpi("TEAM", c.team || "Privé")}
      ${kpi("SEIZOEN", String(c.seizoen_nr))}
    </div>
    <div class="c-kpis">
      ${kpi("RACES", String(st.events || 0))}
      ${kpi("OVERWINNINGEN", String(st.winst || 0))}
      ${kpi("TITELS", String(st.titels || 0), st.titels ? "var(--goud)" : "")}
    </div>
  </section>
  ${fenna && !stopped ? `<section class="paneel c-blok fenna-blok">
    <div class="c-kop">FENNA'S ADVIES <span class="c-band">♥ ${esc(c.band?.naam || "")} · ${meervoud(c.band?.races || 0, "race", "races")} samen</span></div>
    ${fenna}
    ${c.band?.volgende ? `<div class="sub">Nog ${meervoud(c.band.nog, "race", "races")} tot ${esc(c.band.volgende)}</div>` : ""}
  </section>` : ""}
  ${(c.herinneringen || []).length ? `<section class="paneel c-blok"><div class="c-kop">FENNA ONTHOUDT</div>
    ${c.herinneringen.map(([w, t]) => `<div class="c-rij2"><span>${esc(w)}</span><b>${esc(t)}</b></div>`).join("")}</section>` : ""}
  ${a ? `<section class="paneel c-blok"><div class="c-kop">AARTSRIVAAL</div>
    <div class="c-naam klein">${esc(a.naam)}</div>
    <div class="sub">${esc(a.team)} · #${esc(a.nummer)}</div>
    <div class="c-rij2"><span>Onderling</span><b>${score[0] || score[1] ? `${score[0]} – ${score[1]} ${score[0] > score[1] ? "voor jou" : score[1] > score[0] ? "voor hem" : "gelijk"}` : "nog niet tegen elkaar"}</b></div>
  </section>` : ""}
  ${nieuws ? `<section class="krant"><div class="krant-kop">DE PADDOCK POST · ${esc(datumTekst(nieuws.datum, false))}</div>
    <div class="krant-titel">${esc(nieuws.kop)}</div><div class="krant-tekst">${esc(nieuws.tekst)}</div></section>` : ""}`;
}

function posKleur(p) { return p === 1 ? "var(--goud)" : p <= 3 ? "#E5E7EB" : "var(--tekst-zacht)"; }

function cUitslagen(c) {
  const lijst = c.uitslagen || [];
  if (!lijst.length) return `<div class="leegtekst">Nog geen races gereden.</div>`;
  return `<div class="paneel lijst">${lijst.map((u, i) => `
    <button class="rij" data-ga="${esc(pad("c", c.id, "uitslagen", i))}" style="grid-template-columns:52px 1fr auto">
      <div class="c-pos" style="color:${posKleur(u.positie)}">P${esc(u.positie)}</div>
      <div><div class="naam">${esc(u.event)}${u.nat ? " 🌧" : ""}${u.soort === "duel" ? ' <span class="label">DUEL</span>' : ""}</div>
        <div class="sub">${esc(u.plaats)} · ${esc(u.auto)}${u.kampioenschap ? ` · ${esc(u.kampioenschap)}${u.ronde ? ` ronde ${esc(u.ronde)}` : ""}` : ""}</div></div>
      <div class="rechts" style="flex-direction:column;align-items:flex-end;gap:2px">
        <span>${esc(u.tijd)}</span><span>${esc(datumTekst(u.datum, false))}</span>
      </div>
    </button>`).join("")}</div>`;
}

function uitslagDetail(c, i) {
  const u = (c.uitslagen || [])[i];
  if (!u) return `<div class="leegtekst">Deze uitslag bestaat niet meer.</div>`;
  const rijen = (u.veld || []).map((v) => `<div class="c-veld ${v.jij ? "jij" : ""}">
      <span class="c-pos" style="color:${posKleur(v.pos)}">${esc(v.pos)}</span>
      <span><b>${esc(v.naam)}</b>${v.aartsrivaal ? ' <span class="c-aarts">aartsrivaal</span>' : ""}<br><small>${esc(v.team)}</small></span>
      <span class="c-tijd">${esc(v.tijd)}<br><small>+${esc(v.punten)}</small></span>
    </div>`).join("");
  return `
  <section class="paneel c-blok">
    <div class="c-kop">${esc((u.event || "").toUpperCase())} · ${esc((u.plaats || "").toUpperCase())}</div>
    <div class="c-groot" style="color:${posKleur(u.positie)}">P${esc(u.positie)}</div>
    <div class="sub">${esc(datumTekst(u.datum))} · ${esc(u.auto)} · ${esc(u.tijd)}${u.nat ? " · nat" : ""}</div>
    ${u.kampioenschap ? `<div class="sub">${esc(u.kampioenschap)}${u.ronde ? ` · ronde ${esc(u.ronde)}` : ""}</div>` : ""}
    <div class="c-kpis">
      ${u.kampioenschap ? kpi("PUNTEN", `+${u.punten}`, "#86efac") : kpi("PRIJZENGELD", geld(u.prijzengeld), u.prijzengeld ? "#86efac" : "")}
      ${kpi("REPUTATIE", `+${u.reputatie}`)}
      ${u.promotie ? kpi("PROMOTIE", u.promotie, "var(--goud)") : ""}
    </div>
  </section>
  ${u.fenna ? `<section class="fenna-bel">🎙 Fenna: “${esc(u.fenna)}”</section>` : ""}
  <section class="paneel c-blok"><div class="c-kop">UITSLAG</div>${rijen}
    ${u.maatstaf ? `<div class="sub" style="margin-top:8px">Maatstaf voor de rivalen: ${esc(u.maatstaf)}</div>` : ""}</section>
  ${u.kop ? `<section class="krant"><div class="krant-kop">DE PADDOCK POST</div><div class="krant-titel">${esc(u.kop)}</div><div class="krant-tekst">${esc(u.kop_tekst)}</div></section>` : ""}`;
}

function cSeizoen(c) {
  const s = c.seizoen;
  const titels = c.titels || [];
  let html = "";
  if (s) {
    html += `<section class="paneel c-blok">
      <div class="c-kop">${s.afscheid ? "🏁 AFSCHEIDSTOERNEE" : "KAMPIOENSCHAP"} · ${esc(s.klasse.toUpperCase())}</div>
      <div class="c-naam klein">${esc(s.naam)}</div>
      ${s.team ? `<div class="sub">Teamkampioenschap · ${esc(s.team)}</div>` : ""}
      ${s.prijzen && s.prijzen.length && !s.afscheid ? `<div class="c-rij2"><span>Eindprijs P1 / P2 / P3</span><b style="color:#86efac">${s.prijzen.map(kGeld).join(" / ")}</b></div>` : ""}
      <div class="c-rondes">${s.rondes.map((x) => `<div class="c-ronde ${x.gereden ? "klaar" : ""}">
        <span class="c-rn">${esc(x.nummer)}</span><span>${esc(x.circuit || x.plaats)}</span>
        <b>${x.gereden ? `P${esc(x.positie)} · +${esc(x.punten)}` : "nog rijden"}</b></div>`).join("")}</div>
    </section>
    <section class="paneel c-blok"><div class="c-kop">STAND · JIJ STAAT P${esc(s.plek)}</div>
      ${s.stand.map((x, i) => `<div class="c-veld ${x.jij ? "jij" : ""}"><span class="c-pos">${i + 1}</span><span><b>${esc(x.naam)}</b><br><small>${esc(x.team)}</small></span><span class="c-tijd">${esc(x.punten)}</span></div>`).join("")}
    </section>`;
  } else {
    html += `<div class="leegtekst">Er loopt nu geen kampioenschap. Kies er een bij Seizoen in Project 37.</div>`;
  }
  if (titels.length) {
    html += `<section class="paneel c-blok"><div class="c-kop">JOUW SEIZOENEN</div>
      ${titels.map((t) => `<div class="c-rij2"><span>${t.positie === 1 ? "🏆 " : ""}${esc(t.naam)} <small class="sub">seizoen ${esc(t.seizoen)}</small></span><b ${t.positie === 1 ? 'style="color:var(--goud)"' : ""}>${t.positie === 1 ? "Kampioen" : `${esc(t.positie)}e`} · ${esc(t.punten)} p</b></div>`).join("")}</section>`;
  }
  return html;
}

function bekers(c) {
  const k = c.trofeekast || {};
  return (k.planken || []).flatMap((p) => p.bekers || []);
}

function bekerTegel(c, b) {
  const i = bekers(c).indexOf(b);
  return `<button class="c-beker" data-ga="${esc(pad("c", c.id, "kast", i))}">
    <span class="c-beker-icoon">${esc(b.icoon)}</span>
    <span class="c-beker-naam">${esc(b.naam)}</span>
    <span class="c-beker-sub">${esc(b.plaats || "")}${b.datum ? ` · ${esc(datumTekst(b.datum, false))}` : ""}</span>
  </button>`;
}

function cKast(c) {
  const k = c.trofeekast || {};
  const alle = bekers(c);
  if (!alle.length) return `<div class="leegtekst">De kast is nog leeg. Je eerste podium komt hier te staan.</div>`;
  const cij = k.cijfers || {};
  const zoek = (h) => alle.find((b) => b.datum === h.datum && b.naam === h.naam && b.soort === h.soort) || h;
  return `
  <section class="paneel c-blok"><div class="c-kop">HOOGTEPUNTEN</div>
    <div class="c-bekers">${(k.hoogtepunten || []).map((h) => bekerTegel(c, zoek(h))).join("")}</div></section>
  ${(k.planken || []).filter((p) => (p.bekers || []).length).map((p) => `
  <section class="paneel c-blok"><div class="c-kop">${esc(p.naam.toUpperCase())} · ${p.bekers.length}</div>
    <div class="c-bekers">${p.bekers.map((b) => bekerTegel(c, b)).join("")}</div></section>`).join("")}
  <section class="paneel c-blok"><div class="c-kop">IN CIJFERS</div>
    <div class="c-kpis">${kpi("EVENTS", String(cij.events || 0))}${kpi("WINST", `${cij.winst || 0} (${cij.winst_pct || 0}%)`)}${kpi("PODIUMS", String(cij.podiums || 0))}</div>
    <div class="c-kpis">${kpi("BESTE REEKS", `${cij.reeks || 0}× podium`)}${kpi("NATTE ZEGES", String(cij.nat_winst || 0))}${kpi("PRIJZENGELD", kGeld(cij.prijzengeld), "#86efac")}</div>
  </section>`;
}

function bekerDetail(c, i) {
  const b = bekers(c)[i];
  if (!b) return `<div class="leegtekst">Deze beker bestaat niet meer.</div>`;
  return `<section class="paneel c-blok" style="text-align:center">
    <div class="c-beker-groot">${esc(b.icoon)}</div>
    <div class="c-naam">${esc(b.naam)}</div>
    <div class="sub">${esc(datumTekst(b.datum, false))}</div>
    ${b.event ? `<div class="c-rij2"><span>Event</span><b>${esc(b.event)}</b></div>` : ""}
    ${b.plaats ? `<div class="c-rij2"><span>Waar</span><b>${esc(b.plaats)}${b.nat ? " 🌧" : ""}</b></div>` : ""}
    ${b.auto ? `<div class="c-rij2"><span>Auto</span><b>${esc(b.auto)}</b></div>` : ""}
    ${b.tijd ? `<div class="c-rij2"><span>Tijd</span><b>${esc(b.tijd)}</b></div>` : ""}
  </section>
  ${b.kop ? `<section class="krant"><div class="krant-kop">DE PADDOCK POST · ${esc(datumTekst(b.datum, false))}</div><div class="krant-titel">${esc(b.kop)}</div><div class="krant-tekst">${esc(b.kop_tekst || "")}</div></section>` : ""}`;
}

function cGarage(c) {
  const lijst = c.garage || [];
  if (!lijst.length) return `<div class="leegtekst">Geen auto's in je carrièregarage.</div>`;
  return `<div class="paneel lijst">${lijst.map((g) => {
    const status = g.schade ? `<span class="label rood">WERKPLAATS · ${esc(geld(g.schade))}</span>`
      : g.teamauto ? `<span class="label accent">TEAMAUTO${g.team ? ` · ${esc(g.team)}` : ""}</span>`
      : g.te_laat ? `<span class="label rood">BEURT ${esc(g.te_laat)} TE LAAT</span>`
      : g.sinds_beurt >= g.beurt_elke ? `<span class="label geel">TOE AAN BEURT</span>`
      : `<span class="label">beurt over ${esc(g.beurt_elke - g.sinds_beurt)}</span>`;
    return `<div class="rij" style="grid-template-columns:1fr auto">
      <div><div class="naam">${esc(g.naam)}${g.start ? ' <span class="sub">(startauto)</span>' : ""}</div>
        <div class="sub">${meervoud(g.races, "race", "races")}${g.gekocht_voor ? ` · gekocht voor ${esc(geld(g.gekocht_voor))}` : ""}</div></div>
      <div class="rechts">${status}</div></div>`;
  }).join("")}</div>`;
}
