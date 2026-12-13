const $ = s => document.querySelector(s);
const APP = { layer: LAYERS[0], open: null };

APP.preview = {};
for (const L of LAYERS) {
  if (!L.palette_options) continue;
  const id = QS.get(L.palette_key) || QS.get("palette"), o = id && L.palette_options[id];
  if (o && o.colours.length === L.cats.length) { L.cats.forEach((c, k) => { c.color = o.colours[k]; }); APP.preview[L.palette_key] = id; }
}
if (Object.keys(APP.preview).length) {
  const t = document.createElement("span"); t.className = "tag pv"; t.id = "previewTag";
  t.textContent = "palette preview: " + Object.entries(APP.preview).map(([k, v]) => k + " " + v).join(" · ");
  t.title = "Previewing palette options (not the default). Remove ?palette= from the address to see the default.";
  $("#brand").appendChild(t);
}

/* a probability as shown: never "1.00" (95 of 829 guesses would round to it); the payload keeps the raw value */
const fmtP = p => { const s = p.toFixed(2); return s === "1.00" ? "above 0.99" : s; };
const stage = $("#stage");
APP.globe = new Globe($("#globe"), $("#globeOverlay"), sharedGlobeOptions({ maxZoom: 24, fit: () => globeRoom() }));
APP.points = new PointLayer(APP.globe, SETS, PALETTE.marks);
APP.globe.points = APP.points;

function globeRoom() {
  const w = stage.clientWidth, h = stage.clientHeight, foot = $("#stageFoot"), b = $("#brand");
  const top = b.offsetTop + b.offsetHeight + 8, bottom = (foot ? foot.offsetTop : h) - 6;
  const band = Math.max(40, bottom - top), r = Math.max(20, Math.min(w * .46, band / 2));
  return { cx: w / 2, cy: top + band / 2, r, top, bottom };
}

/* ------------------------------------------------------------ layer control and stepper */
function renderNav() {
  const i = LAYERS.indexOf(APP.layer), n = LAYERS.length, nm = k => LAYERS[(i + k + n) % n].label;
  const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest("#metrics") ? document.activeElement.id : null;
  $("#metrics").innerHTML =
    `<button type="button" id="layer-prev" class="step" aria-label="Previous layer: ${esc(nm(-1))}" title="Previous layer: ${esc(nm(-1))}"><span aria-hidden="true">‹</span></button>` +
    `<button type="button" id="layerBtn" aria-haspopup="dialog" aria-expanded="${!$("#layersPanel").hidden}" title="All layers"><span class="cur" aria-hidden="true"></span><span class="ln">${esc(APP.layer.label)}</span><span class="n">${i + 1}/${n}</span><span class="car" aria-hidden="true">▾</span></button>` +
    `<button type="button" id="layer-next" class="step" aria-label="Next layer: ${esc(nm(1))}" title="Next layer: ${esc(nm(1))}"><span aria-hidden="true">›</span></button>`;
  $("#layer-prev").onclick = () => APP.stepLayer(-1);
  $("#layer-next").onclick = () => APP.stepLayer(1);
  $("#layerBtn").onclick = () => APP.openLayers($("#layersPanel").hidden);
  for (const b of [$("#layer-prev"), $("#layer-next")]) b.onkeydown = e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); APP.stepLayer(e.key === "ArrowLeft" ? -1 : 1, b.id); } };
  if (focused && $("#" + focused)) $("#" + focused).focus({ preventScroll: true });
}
APP.stepLayer = function (dir, focusId) {
  const n = LAYERS.length, j = (LAYERS.indexOf(APP.layer) + dir + n) % n, L = LAYERS[j];
  APP.setLayer(L.id);
  const el = $("#stepName"); el.textContent = `${L.label} · ${j + 1} of ${n}`;
  el.classList.add("on"); clearTimeout(APP._stepT); APP._stepT = setTimeout(() => el.classList.remove("on"), 2600);
  if (focusId && $("#" + focusId)) $("#" + focusId).focus({ preventScroll: true });
  return L.id;
};
APP.setLayer = function (id) {
  const L = LAYER[id]; if (!L) return;
  const prevSet = APP.layer.set; APP.layer = L;
  if (APP.open && APP.open.set !== L.set) APP.open = null;
  APP.points.setLayer(L); APP.points.setSelected(APP.open);
  renderNav(); renderLegend();
  // Pulotu is Austronesia only: turn the globe there when its layers come on (and back when they go)
  if (L.set !== prevSet && !APP.open) { if (L.set === "pulotu") APP.globe.flyToLL(150, -5, !APP.booted); else APP.globe.flyToLL(GLOBE_SHARED.view.lon0, GLOBE_SHARED.view.lat0, !APP.booted); }
  if (APP.open) renderCard(); else renderOverview();
  if (!$("#layersPanel").hidden) renderLayersPanel();
};

/* ------------------------------------------------------------ legend */
function counts(L) {
  const c = L.cats.map(() => 0); let nc = 0;
  for (const r of SETS[L.set]) { const k = catOf(L, r); if (k === null) nc++; else c[k]++; }
  return { cats: c, nc };
}
function swatch(cat) {
  return cat.kind === "speculative" ? `<span class="sw ring" style="--c:${cat.color}"></span>` : `<span class="sw" style="background:${cat.color}"></span>`;
}
function renderLegend() {
  const L = APP.layer, n = counts(L);
  let h = L.cats.map((c, i) => `<div class="lg${c.kind === "speculative" ? " spec" : ""}" data-n="${n.cats[i]}">${swatch(c)}<span class="lb">${esc(legendLabel(c))}</span><span class="ct">${fmtInt(n.cats[i])}</span></div>`).join("");
  h += `<div class="lg na" data-n="${n.nc}"><span class="sw nc"></span><span class="lb">${esc(L.nc)}</span><span class="ct">${fmtInt(n.nc)}</span></div>`;
  $("#legend").innerHTML = h;
  $("#legend").classList.add("words");
  $("#noteFull").hidden = true;
  fitLegend();
  fitNote();
}

function fitNote() {
  const L = APP.layer, n = $("#legendNote");
  n.classList.remove("short");
  for (const t of [L.note, L.note_short, L.note_tiny].filter(Boolean)) {   // the longest version that fits
    n.textContent = t; if (n.scrollWidth <= n.clientWidth + 1) break;
    n.classList.add("short");
  }
  n.title = L.note; $("#noteFull").textContent = L.note;
  n.setAttribute("aria-label", L.note + " (tap for the full note)");
}
function toggleNote(on) {
  const f = $("#noteFull"), v = on === undefined ? f.hidden : on;
  f.hidden = !v; $("#legendNote").setAttribute("aria-expanded", String(v));
}
$("#legendNote").onclick = () => toggleNote();
$("#legendNote").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleNote(); } };
$("#noteFull").onclick = () => toggleNote(false);
addEventListener("resize", () => fitNote());
/* legend labels are short; the long wording is in the column and the cards */
function legendLabel(c) { return c.short || c.label; }

const LEGEND_SHORT = matchMedia("(max-height: 520px)");
function fitLegend() {
  const Lg = $("#legend"); if (!Lg) return;
  const ROWS = LEGEND_SHORT.matches ? 1 : 2;
  Lg.classList.remove("scroll"); Lg.style.height = "";
  const items = [...Lg.querySelectorAll(".lg")]; if (!items.length) return;
  const rows = new Set(items.map(e => e.offsetTop)).size, rowH = Math.max(...items.map(e => e.offsetHeight));
  const gap = parseFloat(getComputedStyle(Lg).rowGap) || 0;
  if (rows > ROWS) { Lg.classList.add("scroll"); Lg.scrollLeft = 0; }
  Lg.style.height = (ROWS * rowH + (ROWS - 1) * gap) + "px";
}
addEventListener("resize", fitLegend);
$("#legend").onwheel = e => { const Lg = e.currentTarget; if (Lg.scrollWidth > Lg.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { Lg.scrollLeft += e.deltaY; e.preventDefault(); } };

/* ------------------------------------------------------------ the layer overview (column) */
const CAVEATS = {
  high_gods: ["“Not coded” is not “absent”: 516 of 1,291 societies have no code, and the Atlas's own “absent” means absent or not reported in substantial descriptions.",
    "Related societies share ancestors and neighbours borrow, so these are not independent cases. On language trees across 29 families, high gods show about 46 gains (parsimony range 30–59) with all codes, or 37 (27–43) without the 238 pre-1950-only codes, and many losses. Language-tree parsimony cannot separate independent invention from within-family horizontal borrowing or unresolved Glottolog polytomies.",
    "Coded 1962–71 from ethnographies with a median focal year of 1920: beliefs as outsiders recorded them."],
  moralizing: ["Many moralizing codes reflect adopted Islam or Christianity: the sources tie 35 of 198 to them; a rough region-and-era rule (a heuristic that over-flags) would flag 188.",
    "So the number of moralizing high gods that arose inside these language families is somewhere between about 6 and 34, or 3 and 30 without the codes whose sources all predate 1950; the width comes from the question of world-religion borrowing.",
    "Northern Africa has 26 moralizing among 27 coded societies, Papuasia 0 of 34: a pattern of descent and spread, not of independent invention."],
  high_god_spec: ["Filled points are coded. Hollow points are guesses inferred from relatives (speculative) for societies the Atlas does not code: PastML reconstructs the state from coded relatives on a language tree.",
    "The outline's opacity follows the guess's probability (faint near 0.5, solid near 1). A probability that would round to 1.00 is shown as “above 0.99”: none of these guesses is certain.",
    "Where several societies share one recorded position, the globe draws them a few pixels apart around it, joined by faint spokes, so every point can be seen and tapped (display only).",
    "A guess is never a code. 107 uncoded societies are on no tree used and get no guess."],
  coding_era: ["The focal year is the time the ethnography describes. The Atlas itself was coded in 1962–71 and revised in 1999.",
    "Only 63 of 1,283 dated societies are described before 1850; 8 have no year.",
    "Earlier periods are not a window on the deep past: they are a few societies with old sources."],
  family: ["Top-level families from Glottolog 5.2. Societies in one family share ancestry, so their codes are not independent observations (Galton's problem).",
    "Afro-Asiatic and Indo-European hold 104 of the 198 moralizing cases; Atlantic-Congo, the largest family here, has 10."],
  pulotu_gods: ["Pulotu covers 137 Austronesian cultures only; its percentages cannot be set beside the world samples.",
    "It records each culture's traditional state: by Pulotu's own definition, the earliest period whose sources allow a detailed reconstruction of the indigenous religion (median year 1895).",
    "On the Austronesian language trees, gods are reconstructed at the family's root, with losses rather than gains."],
  pulotu_punishment: ["Supernatural punishment is much broader than the Atlas's “moralizing high god”: spirits and ancestors can punish too.",
    "Present in 120 of 124 coded cultures; reconstructed at the Austronesian root."],
};
function renderOverview() {
  const L = APP.layer, n = counts(L), i = LAYERS.indexOf(L), recs = SETS[L.set];
  let h = `<p class="eyebrow">${esc(L.group)} · layer ${i + 1} of ${LAYERS.length}</p><h1>${esc(L.label)}</h1><p class="sub">${esc(L.about)}</p>`;
  h += `<div class="headline">` + L.cats.map((c, k) => `<div class="hl${c.kind === "speculative" ? " spec" : ""}"><span class="big" style="color:${c.color}">${fmtInt(n.cats[k])}</span><div class="k">${esc(c.label)}</div></div>`).join("") +
    `<div class="hl"><span class="big nc">${fmtInt(n.nc)}</span><div class="k">${esc(L.nc)}</div></div></div>`;
  h += `<p class="sub">${fmtInt(recs.length)} ${L.set === "ea" ? "societies (Ethnographic Atlas)" : "cultures (Pulotu)"} on the globe.</p>`;
  if (L.speculative) h += calibrationHTML();
  h += `<h2>What this layer can and cannot tell</h2><ul class="cav">` + (CAVEATS[L.id] || []).map(t => `<li>${esc(t)}</li>`).join("") + `</ul>`;
  h += `<h2>${L.set === "ea" ? "Societies" : "Cultures"} by category<small>tap a name to open its card</small></h2>`;
  const groups = L.cats.map(() => []), none = [];
  recs.forEach((r, k) => { const c = catOf(L, r); (c === null ? none : groups[c]).push(k); });
  // the names are written into a list only when it is opened (a closed list holds no hidden text)
  const lists = [];
  const list = (idx, title, cls) => { lists.push(idx); return `<details class="grp${cls || ""}" data-k="${lists.length - 1}"><summary>${esc(title)} <span class="n">${fmtInt(idx.length)}</span></summary><p class="names"></p></details>`; };
  L.cats.forEach((c, k) => { h += list(groups[k], c.label, c.kind === "speculative" ? " spec" : ""); });
  h += list(none, L.nc, " na");
  setBody(`<div data-role="result" data-overview="${L.id}">${h}</div>`);
  $("#colBody").querySelectorAll("details.grp").forEach(d => d.addEventListener("toggle", () => {
    const p = d.querySelector(".names");
    if (d.open && !p.childNodes.length) { p.innerHTML = lists[Number(d.dataset.k)].slice().sort((a, b) => recs[a].n.localeCompare(recs[b].n)).map(k => `<span data-open="${k}">${esc(recs[k].n)}</span>`).join(" · "); wireOpen(p, L.set); }
    else if (!d.open) p.innerHTML = "";
  }));
  renderFoot();
}

const pct = x => Math.round(x * 100) + "%";
/* a kind of tree's confident guesses (probability 0.9 or more) count as overconfident when they are right at least 5 points
   less often than they claim (dated trees: 86% right at a mean of 98%; Glottolog trees: 95% at 96%, not flagged) */
const overconfident = b => b && b.mean_probability !== undefined && b.mean_probability - b.accuracy >= 0.05;

function familyRuleText(T, withMoralizing = true) {
  const F = T.family_majority;
  if (!F) return "";
  const avg = (T.dated + T.glottolog) / 2;
  const edgePp = Math.round((avg - F.any_high_god) * 100);
  const share = (F.any_high_god - T.baseline) / (avg - T.baseline);
  let t = `A simpler rule, the most common answer among the other coded societies of the same language family, scores ${pct(F.any_high_god)} for high gods, ` +
    `so ${share >= 0.85 ? `almost all of the trees' edge (+${edgePp} pp over family majority)` : share >= 0.5 ? "most of the trees' edge" : "part of the trees' edge"} over ${pct(T.baseline)} comes from knowing the family.`;
  if (withMoralizing && F.moralizing !== undefined && T.moralizing) {
    const best = Math.max(T.moralizing.dated, T.moralizing.glottolog);
    t += ` For moralizing gods that rule scores ${pct(F.moralizing)}, ${F.moralizing > best ? "slightly above" : F.moralizing < Math.min(T.moralizing.dated, T.moralizing.glottolog) ? "below" : "level with"} the trees (${pct(T.moralizing.dated)} dated, ${pct(T.moralizing.glottolog)} Glottolog).`;
  }
  return t;
}
/* the reader's sentence on the like-for-like test, shared by the column and the About panel */
function guessTestText(T) {
  const g29 = T.glottolog_29fam && T.glottolog_29fam.any_high_god;
  const gBand = g29 ? g29.band_0_9_to_1 : T.confident.glottolog;
  const g18Band = g29 && g29.non_dated_18 ? g29.non_dated_18.band_0_9_to_1 : null;
  const datedOver = overconfident(T.confident.dated);
  const glotOver = overconfident(gBand) || overconfident(g18Band);
  let conf = ` Guesses given 90% or more were right ${pct(T.confident.dated.accuracy)} of the time (mean ${pct(T.confident.dated.mean_probability)}) on dated trees`;
  if (g29 && g18Band) {
    conf += ` and ${pct(gBand.accuracy)} (mean ${pct(gBand.mean_probability)}) across all 29 Glottolog families (n ${g29.n}; ${pct(g18Band.accuracy)} at ${pct(g18Band.mean_probability)} mean on the 18 families without dated trees)`;
  } else {
    conf += ` and ${pct(gBand.accuracy)} on Glottolog trees`;
  }
  const kinds = [];
  if (datedOver) kinds.push("dated trees");
  if (glotOver) kinds.push(g18Band && !overconfident(gBand) ? "non-dated Glottolog families" : "Glottolog trees");
  conf += kinds.length ? `, so confident guesses from ${kinds.join(" and ")} are somewhat overconfident.` : ".";
  return `On the same ${T.n} societies, each hidden in turn and guessed back, high-god guesses from either kind of language tree (Glottolog or dated) were right about ${pct((T.dated + T.glottolog) / 2)} of the time; always guessing “${T.baseline_state}” scores ${pct(T.baseline)}. ` +
    familyRuleText(T) + conf;
}
function calibrationHTML() {
  const T = DATA.meta.guess_test;
  if (!T) return "";
  const row = (x, lab) => `<tr><td>${lab}</td><td>${pct(x)}</td><td>${pct(T.baseline)}</td><td>${T.n}</td></tr>`;
  return `<h2>How good are the guesses<small>same societies for both trees</small></h2>` +
    `<p class="sub" style="margin-bottom:8px">Every coded society on a dated tree (${T.n}) was hidden in turn and guessed back by both kinds of tree.</p>` +
    `<table class="cal"><thead><tr><th>Trees</th><th>right</th><th>always “${esc(T.baseline_state)}”</th><th>n</th></tr></thead><tbody>` +
    row(T.glottolog, "Glottolog trees") + row(T.dated, "dated trees") +
    `</tbody></table><p class="sub">${esc(guessTestText(T))} ` +
    `Where a society sits on a dated tree its guess comes from that tree. Each card quotes the test for its own dataset and trait (moralizing and the Pulotu traits have their own figures).</p>`;
}
function setBody(html) { const b = $("#colBody"); b.innerHTML = html; b.scrollTop = 0; }
function wireOpen(root, set) { root.querySelectorAll("[data-open]").forEach(el => el.onclick = () => APP.openRecord(set, Number(el.dataset.open), false, true)); }
function renderFoot() {
  const L = APP.layer;
  $("#colFoot").innerHTML = `<span class="att lic" id="licLine" data-role="meta" title="${esc(L.licence)}"><b>${esc(L.label)}</b> · ${esc(L.licence)}</span>` +
    `<button class="sgb" type="button" id="aboutOpen" data-role="meta">About &amp; licence</button>`;
  $("#aboutOpen").onclick = () => APP.openAbout(true);
}

/* ------------------------------------------------------------ the society card */
APP.openRecord = function (set, idOrIndex, instant, fly) {
  const recs = SETS[set]; if (!recs) return;
  const i = typeof idOrIndex === "number" ? idOrIndex : recs.findIndex(r => r.id === idOrIndex);
  if (i < 0 || !recs[i]) return;
  if (APP.layer.set !== set) APP.setLayer(LAYERS.find(L => L.set === set).id);
  APP.open = { set, i };
  APP.points.setSelected(APP.open);
  APP.globe.spin = false;
  if (fly || instant) { const r = recs[i]; APP.globe.flyToLL(r.lon, Math.max(-60, Math.min(60, r.lat)), instant); }
  renderCard();
};
APP.close = function () { APP.open = null; APP.points.setSelected(null); renderOverview(); };
function valueRow(c) {
  const meta = [c.sub_case ? `described: ${esc(c.sub_case)}` : "", c.year ? `focal year of the datum ${esc(c.year)}` : ""].filter(Boolean).join(" · ");
  const refs = c.refs || [];
  return `<div class="val"><div class="vk">${esc(c.name)} <span class="vid">${esc(c.var)}${c.society ? " · " + esc(c.society) : ""}</span></div>` +
    `<div class="vv">${esc(c.value)}</div>` + (meta ? `<div class="vm">${meta}</div>` : "") +
    (c.note ? `<div class="vm">Coder's note: “${esc(c.note)}”</div>` : "") +
    (c.same_as_ea034 ? `<div class="vm">Re-uses the Atlas code (identical for all 168 shared societies), not a second opinion.</div>` : "") +
    `<div class="vs">Coded by ${esc(c.coder)} · ${esc(c.dataset)} · <a href="https://doi.org/${esc(c.doi)}" target="_blank" rel="noopener">doi:${esc(c.doi)}</a> · ${esc(c.licence)}</div>` +
    (refs.length ? `<details class="refs" data-refs="${esc(refs.join(""))}"><summary>Ethnographic sources (${refs.length})</summary><p></p></details>` : "") + `</div>`;
}

const GUESS_COLOUR = { any_high_god: ["high_god_spec", "g_present", "g_absent"], moralizing: ["moralizing", "yes", "no"] };
function guessColour(trait, present) {
  const [lid, kp, ka] = GUESS_COLOUR[trait] || GUESS_COLOUR.any_high_god;
  return LAYER[lid].cats.find(k => k.key === (present ? kp : ka)).color;
}
const TRAIT_LABEL = { any_high_god: "Any high god", moralizing: "Moralizing high god", pulotu_gods: "Gods", pulotu_moral_punishment: "Supernatural punishment" };
const TRAIT_TEST = { any_high_god: "High-god guesses (Ethnographic Atlas)", moralizing: "Moralizing guesses (Ethnographic Atlas)",
  pulotu_gods: "Gods guesses (Pulotu)", pulotu_moral_punishment: "Supernatural-punishment guesses (Pulotu)" };

function accuracyLine(trait, g) {
  const C = DATA.meta.calibration, pc = pct, T = DATA.meta.guess_test;
  const from = ` This guess comes from ${g.kind === "phlorest_dated" ? "a dated tree" : "the Glottolog tree"}.`;
  if (trait === "any_high_god" && T) {
    let calNote = "";
    if (g.kind === "phlorest_dated") {
      if (overconfident(T.confident.dated)) calNote = "Confident guesses from dated trees are somewhat overconfident.";
    } else {
      const g29 = T.glottolog_29fam && T.glottolog_29fam.any_high_god;
      if (g29) {
        const b90 = g29.band_0_9_to_1, b18 = g29.non_dated_18 && g29.non_dated_18.band_0_9_to_1;
        const warn = overconfident(b90) || overconfident(b18);
        calNote = `Across all 29 Glottolog families (n ${g29.n}: ${pc(g29.accuracy)} right vs ${pc(g29.family_majority)} family majority), ` +
          `confident guesses (≥90%) were right ${pc(b90.accuracy)} of the time (mean ${pc(b90.mean_probability)}` +
          (b18 ? `; ${pc(b18.accuracy)} at ${pc(b18.mean_probability)} mean on the 18 families without dated trees` : "") +
          (warn ? ", somewhat overconfident)." : ").");
      } else if (overconfident(T.confident.glottolog)) {
        calNote = "Confident guesses from Glottolog trees are somewhat overconfident.";
      }
    }
    return `Tested on the same ${T.n} societies: high-god guesses from either kind of tree were right about ${pc((T.dated + T.glottolog) / 2)} of the time ` +
      `(dated trees ${(T.dated * 100).toFixed(1)}%, Glottolog trees ${(T.glottolog * 100).toFixed(1)}%), against ${pc(T.baseline)} for always guessing “${T.baseline_state}”. ` +
      (T.family_majority ? familyRuleText(T, false) + " " : "") + calNote + from;
  }
  if (trait === "moralizing" && T && T.moralizing) {
    const M = T.moralizing, fm = T.family_majority && T.family_majority.moralizing;
    const g29 = T.glottolog_29fam && T.glottolog_29fam.moralizing;
    return `Tested on the same ${M.n} societies: moralizing guesses were right ${pc(M.dated)} of the time on dated trees and ${pc(M.glottolog)} on Glottolog trees, ` +
      `against ${fm ? pc(fm) + " for family majority and " : ""}${pc(M.baseline)} for always guessing “${M.baseline_state || "absent"}”. ` +
      (g29 ? `Across all 29 Glottolog families (n ${g29.n}): ${pc(g29.accuracy)} vs ${pc(g29.family_majority)} family majority and ${pc(g29.baseline)} always “absent”. ` : "") +
      `High mostly because the trait is rare and clustered.` + from;
  }
  const rows = [["glottolog_topology", "Glottolog trees"], ["phlorest_dated", "dated trees"]].map(([k, lab]) => [C[trait + " / " + k], lab]).filter(r => r[0]);
  if (!rows.length) return "No held-out test is available for this trait.";
  const st = rows[0][0].baseline_state || "present";
  const frac = (x, n) => `${pc(x)} (${Math.round(x * n)}/${n})`;
  const parts = rows.map(([c, lab], j) => `${frac(c.accuracy, c.n)} on ${lab}, against ${frac(c.baseline, c.n)}${j ? "" : ` for always guessing “${st}”`}`);
  let t = `Held-out test: ${TRAIT_TEST[trait] || trait} were right ${parts.join("; ")}.`;
  if (rows.every(([c]) => c.accuracy <= c.baseline)) t += ` No better than always guessing “${st}”.`;
  else if (trait === "moralizing") t += " High mostly because the trait is rare and clustered.";
  return t + from;
}
function guessRow(trait, g) {
  const present = g.state === "present";
  return `<div class="val spec" data-trait="${esc(trait)}"><div class="vk">${esc(TRAIT_LABEL[trait] || trait)} <span class="tag">speculative</span></div>` +
    `<div class="vv"><span class="ring" style="--c:${guessColour(trait, present)};opacity:${specAlpha(g.p).toFixed(2)}"></span>${present ? "probably present" : "probably absent"} · probability ${fmtP(g.p)}</div>` +
    `<div class="vm">Inferred from relatives (speculative): reconstructed by PastML from coded relatives on ${esc(g.tree)}. Not a code.</div>` +
    `<div class="vm acc">${esc(accuracyLine(trait, g))}</div></div>`;
}

function codeNotesHTML(r) {
  const n = r.notes || {}, lines = [];
  if (n.pre1950) lines.push(`<div class="vm" data-note="pre1950"><b>All sources before 1950:</b> every ethnographic source in this code's bibliography is dated before 1950; the newest is from ${esc(n.pre1950.newest)}${n.pre1950.n_sources > 1 ? ` (${n.pre1950.n_sources} sources)` : " (1 source)"}. Later accounts may describe it differently.</div>`);
  if (n.disagree && n.disagree.length) {
    const by = {}; for (const d of n.disagree) (by[d.dataset_text + "|" + d.says] = by[d.dataset_text + "|" + d.says] || []).push(d.entry);
    const parts = Object.entries(by).map(([k, es]) => { const [ds, says] = k.split("|"); return { ds, says, es }; });
    const ds = parts[0].ds, said = parts.map(p => `${esc(p.says)} (${p.es.length > 1 ? "entries" : "entry"} ${p.es.map(e => "“" + esc(e) + "”").join(", ")})`).join("; and ");
    lines.push(`<div class="vm" data-note="disagree"><b>Another dataset disagrees:</b> ${esc(ds)} says ${said}. The Atlas code above is kept as coded; the two were matched by name, place and date, so the match itself can be wrong.</div>`);
  }
  return lines.length ? `<div class="val wr notes"><div class="vk">${lines.length > 1 ? "Notes on this code" : "Note on this code"} <span class="vid">cross-dataset check</span></div>${lines.join("")}</div>` : "";
}
function fillsHTML(r) {
  const fs = (r.notes || {}).fills || [];
  if (!fs.length) return "";
  return `<h2>Other datasets<small>speculative · not a code</small></h2>` + fs.map(f => `<div class="val fill" data-note="fill"><div class="vk">Another dataset <span class="tag">speculative</span> <span class="vid">not an EA code</span></div>` +
    `<div class="vv">From another dataset (speculative): ${esc(f.dataset_text)} says ${esc(f.value)}, matched by ${esc(f.basis)}</div>` +
    `<div class="vm">${esc(f.dataset)}'s own answer, “${esc(f.raw)}”, crosswalked to the Atlas's high-god question.${f.via ? ` This DRH entry is based on ${esc(f.via)}'s coding (via ${esc(f.via)}), so it is not an independent source${fs.some(o => o.dataset === f.via) ? ` (${esc(f.via)}'s own answer is the other line here)` : ""}.` : ""} A hint from another dataset, not an Ethnographic Atlas code.</div>` +
    `<div class="vs">${esc(f.licence)}</div></div>`).join("");
}
function renderCard() {
  const { set, i } = APP.open, r = SETS[set][i], ea = set === "ea";
  let h = `<button class="close" type="button" aria-label="Back to the layer overview" id="closeCard">×</button>`;
  h += `<p class="eyebrow">${ea ? "Society · Ethnographic Atlas" : "Culture · Pulotu"} · ${esc(r.id)}</p><h1 class="country">${esc(r.n)}</h1>`;
  const facts = [
    ["Language family", esc(r.fam || "—")],
    ["Glottocode", r.gc ? `<a href="https://glottolog.org/resource/languoid/id/${esc(r.gc)}" target="_blank" rel="noopener">${esc(r.gc)}</a>` : "none recorded"],
    [ea ? "Focal year" : "Time focus", r.fy !== null && r.fy !== undefined ? esc(r.fy) + (ea ? " <span class=\"q\">(the time the ethnography describes)</span>" : " <span class=\"q\">(traditional state: the earliest period recorded in detail)</span>") : "none recorded"],
  ];
  if (ea && r.reg) facts.push(["Region", esc(r.reg)]);
  const here = APP.points.coLocated(set, i);
  facts.push(["Location", `${r.lat.toFixed(2)}, ${r.lon.toFixed(2)}` + (here.length ? ` <span class="q">(recorded; drawn a few pixels apart from the ${here.length === 1 ? "society" : here.length + " societies"} at the same spot)</span>` : "")]);
  if (here.length) facts.push(["Also here", here.map(j => `<span data-open="${j}" class="also">${esc(SETS[set][j].n)}</span>`).join(" · ")]);
  h += `<dl class="kv">` + facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("") + `</dl>`;
  h += `<h2>Coded values<small>${r.coded.length ? "as the sources code them" : ""}</small></h2>`;
  h += r.coded.length ? r.coded.map(valueRow).join("") + codeNotesHTML(r) : `<p class="empty">${ea ? "The Ethnographic Atlas does not code high gods for this society (EA034 missing)." : "Pulotu codes none of these variables for this culture."}</p>` + fillsHTML(r);
  if (r.world_religion) {
    const w = r.world_religion;
    h += `<div class="val wr"><div class="vk">World-religion note</div><div class="vm">${w.documented
      ? "This moralizing code is flagged as documented outside influence (Islam or Christianity), from the source's own note or the SCCS world-religion code: "
      : "Only a rough region-and-era rule (a heuristic that over-flags) suggests this moralizing code may reflect Islam or Christianity: "}${esc(w.basis)}</div></div>`;
  }
  const gs = Object.entries(r.guess || {});
  if (gs.length) {
    h += `<h2>Inferred from relatives (speculative)<small>a guess, not a code</small></h2>`;
    h += gs.map(([k, g]) => guessRow(k, g)).join("");
  } else if (ea && !r.coded.length) h += `<p class="empty">No guess either: this society is not on any of the language trees used here.</p>`;
  const link = ea ? ["Open on D-PLACE", r.url] : ["Open on Pulotu", r.url];
  h += `<div class="links"><a class="go" href="${esc(link[1])}" target="_blank" rel="noopener">${link[0]} ↗</a></div>`;
  if (!ea) h += `<p class="sub small">Pulotu cultures have no D-PLACE page; the link goes to the culture's page in Pulotu itself.</p>`;
  setBody(`<div data-role="result" data-card="${esc(r.id)}">${h}</div>`);
  $("#closeCard").onclick = () => APP.close();
  wireOpen($("#colBody"), set);
  $("#colBody").querySelectorAll("details.refs").forEach(d => d.addEventListener("toggle", () => {
    d.querySelector("p").textContent = d.open ? d.dataset.refs.split("").join("; ") : "";
  }));
  renderFoot();
}

/* ------------------------------------------------------------ hover, tap, menu, about, keys */
APP.globe.onHover = (pt, cx, cy) => {
  const chip = $("#hoverChip");
  if (!pt) { chip.hidden = true; return; }
  const r = SETS[pt.set][pt.i], L = APP.layer, c = catOf(L, r), p = probOf(L, r);
  const val = c === null ? L.nc : L.cats[c].kind === "speculative" ? `${L.cats[c].label}, p ${fmtP(p)}` : L.cats[c].label;
  chip.innerHTML = `<b>${esc(r.n)}</b><span class="v">${esc(val)}</span>`;
  chip.hidden = false; chip.style.left = Math.min(cx + 14, innerWidth - chip.offsetWidth - 8) + "px"; chip.style.top = (cy + 14) + "px";
};
APP.globe.onTap = pt => { $("#hoverChip").hidden = true; if (pt) APP.openRecord(pt.set, pt.i); };
$("#zoomIn").onclick = () => APP.globe.zoomTo(APP.globe.zoom * 1.5);
$("#zoomOut").onclick = () => APP.globe.zoomTo(APP.globe.zoom / 1.5);

function renderLayersPanel() {
  // one block per point set, layers in stepper order
  const SET_NAME = { ea: `Ethnographic Atlas · ${fmtInt(DATA.ea.length)} societies`, pulotu: `Pulotu · ${fmtInt(DATA.pulotu.length)} Austronesian cultures` }, groups = [];
  for (const L of LAYERS) { let g = groups.find(x => x.name === SET_NAME[L.set]); if (!g) groups.push(g = { name: SET_NAME[L.set], ls: [] }); g.ls.push(L); }
  $("#lpCount").textContent = `${LAYERS.length} layers · in stepper order`;
  $("#lpGrid").innerHTML = groups.map(g => `<div class="lg-blk"><h4>${esc(g.name)}</h4>` + g.ls.map(L =>
    `<button type="button" class="lyr" data-layer="${L.id}" aria-current="${L === APP.layer}"><span class="t">${LAYERS.indexOf(L) + 1}. ${esc(L.label)}</span><span class="d">${esc(L.about)}</span><span class="li">${esc(L.licence)}</span></button>`).join("") + `</div>`).join("");
  $("#lpGrid").querySelectorAll("[data-layer]").forEach(b => b.onclick = () => { APP.setLayer(b.dataset.layer); APP.openLayers(false); });
}
APP.openLayers = function (on) {
  $("#layersPanel").hidden = !on; if (on) renderLayersPanel();
  const b = $("#layerBtn"); if (b) b.setAttribute("aria-expanded", String(!!on));
};
$("#lpClose").onclick = () => APP.openLayers(false);
$("#layersPanel").onclick = e => { if (e.target.id === "layersPanel") APP.openLayers(false); };
APP.openAbout = function (on) { $("#about").hidden = !on; };
{ const el = document.querySelector('[data-fill="guess-test"]'), T = DATA.meta.guess_test;
  if (el) el.textContent = T ? guessTestText(T) : "No accuracy test is available."; }
$("#aboutClose").onclick = () => APP.openAbout(false);
addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("#noteFull").hidden) { toggleNote(false); return; }
  if (!$("#layersPanel").hidden) { APP.openLayers(false); $("#layerBtn").focus(); }
  else if (!$("#about").hidden) APP.openAbout(false);
  else if (APP.open) APP.close();
});

APP.setLayer(LAYERS[0].id);
bootAtlas(APP).then(() => { APP.booted = true; });
