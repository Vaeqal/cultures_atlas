"use strict";
const J = id => JSON.parse(document.getElementById(id).textContent);
const DATA = J("payload-culture");
const PALETTE = J("concept-palette");
const hex2rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const SETS = { ea: DATA.ea, pulotu: DATA.pulotu };
const LAYERS = DATA.layers;
const LAYER = {}; for (const L of LAYERS) LAYER[L.id] = L;
/* the category index a point takes on a layer (null = not coded), and the probability of a speculative value */
function catOf(L, rec) { const v = rec.v[L.id]; return v === null || v === undefined ? null : Array.isArray(v) ? v[0] : v; }
function probOf(L, rec) { const v = rec.v[L.id]; return Array.isArray(v) ? v[1] : null; }
const fmtInt = n => n.toLocaleString("en-GB");
