const D2R = Math.PI / 180;
function unitVec(lonDeg, latDeg) {
  const lo = lonDeg * D2R, la = latDeg * D2R, c = Math.cos(la);
  return [c * Math.sin(lo), Math.sin(la), c * Math.cos(lo)];
}
const PROJ_ORTHO = {
  forward(g, x, y, z) {
    const cl = Math.cos(g.lon), sl = Math.sin(g.lon), ca = Math.cos(g.lat), sa = Math.sin(g.lat);
    const x1 = x * cl - z * sl, z1 = x * sl + z * cl;
    return [x1, y * ca - z1 * sa, y * sa + z1 * ca];
  },
  inverse(g, px, py) {
    let q = px * px + py * py; if (q > .998) { const k = Math.sqrt(.998 / q); px *= k; py *= k; q = .998; }
    const z = Math.sqrt(1 - q), ca = Math.cos(g.lat), sa = Math.sin(g.lat);
    const lat = Math.asin(Math.max(-1, Math.min(1, py * ca + z * sa))), lon = g.lon + Math.atan2(px, z * ca - py * sa);
    return [Math.atan2(Math.sin(lon), Math.cos(lon)) / D2R, lat / D2R, z];
  },
};
function PointSet(lon, lat) {
  const n = lon.length; this.n = n; this.lon = lon; this.lat = lat;
  this.xyz = new Float64Array(n * 3);
  const cellOf = new Int32Array(n), start = new Int32Array(360 * 180 + 1);
  for (let i = 0; i < n; i++) {
    const v = unitVec(lon[i], lat[i]); this.xyz[i * 3] = v[0]; this.xyz[i * 3 + 1] = v[1]; this.xyz[i * 3 + 2] = v[2];
    const cx = ((Math.floor(lon[i] + 180) % 360) + 360) % 360, cy = Math.max(0, Math.min(179, Math.floor(lat[i] + 90)));
    cellOf[i] = cy * 360 + cx; start[cellOf[i] + 1]++;
  }
  for (let c = 0; c < 360 * 180; c++) start[c + 1] += start[c];
  const fill = start.slice(0, 360 * 180), items = new Int32Array(n);
  for (let i = 0; i < n; i++) items[fill[cellOf[i]]++] = i;
  this.start = start; this.items = items;
}
/* co-located members: records with exactly the same recorded coordinates, in slots ordered by id */
function coLocate(recs) {
  const by = new Map(), grp = new Int32Array(recs.length).fill(-1), slot = new Uint8Array(recs.length), groups = [];
  recs.forEach((r, i) => { const k = r.lat + "," + r.lon; if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  for (const m of by.values()) if (m.length > 1) {
    m.sort((a, b) => (recs[a].id < recs[b].id ? -1 : recs[a].id > recs[b].id ? 1 : 0));
    m.forEach((i, s) => { grp[i] = groups.length; slot[i] = s; });
    groups.push(m);
  }
  return { grp, slot, groups };
}
PointSet.prototype.query = function (lonDeg, latDeg, radDeg, fn) {
  const la0 = Math.max(-90, latDeg - radDeg), la1 = Math.min(90, latDeg + radDeg);
  const r0 = Math.max(0, Math.floor(la0 + 90)), r1 = Math.min(179, Math.floor(la1 + 90));
  const cosm = Math.cos(Math.max(Math.abs(la0), Math.abs(la1)) * D2R);
  let c0 = 0, nc = 360;
  if (cosm > 1e-3 && radDeg / cosm < 179) { const hw = radDeg / cosm; c0 = Math.floor(lonDeg - hw + 180); nc = Math.min(360, Math.floor(lonDeg + hw + 180) - c0 + 1); }
  for (let r = r0; r <= r1; r++) for (let k = 0; k < nc; k++) {
    const c = r * 360 + (((c0 + k) % 360) + 360) % 360;
    for (let j = this.start[c]; j < this.start[c + 1]; j++) fn(this.items[j]);
  }
};

function PointLayer(globe, sets, opts) {
  const L = this; L.g = globe; L.o = Object.assign({ dot: 3.1, ring: 3.5, none: 1.6, pickMouse: 7, pickTouch: 16 }, opts || {});   // colours: the theme's marks (PALETTE.marks)
  L.sets = {}; for (const [k, recs] of Object.entries(sets)) L.sets[k] = { recs, ps: new PointSet(recs.map(r => r.lon), recs.map(r => r.lat)), co: coLocate(recs) };
  L.cur = null; L.layer = null; L.hover = null; L.selected = null; L.drawn = 0;
}
/* colour the set this layer reads; an order array draws not coded < speculative < coded */
PointLayer.prototype.setLayer = function (layer) {
  const L = this, S = L.sets[layer.set]; L.layer = layer; L.cur = layer.set; L.hover = null;
  const n = S.recs.length; L.kind = new Uint8Array(n); L.col = new Array(n); L.alpha = new Float32Array(n);
  const tiers = [[], [], []];
  S.recs.forEach((r, i) => {
    const c = catOf(layer, r);
    if (c === null) { L.kind[i] = 0; tiers[0].push(i); return; }
    const cat = layer.cats[c], spec = cat.kind === "speculative";
    L.kind[i] = spec ? 1 : 2; L.col[i] = cat.color;
    L.alpha[i] = spec ? specAlpha(probOf(layer, r)) : 1;
    tiers[spec ? 1 : 2].push(i);
  });
  L.order = tiers[0].concat(tiers[1], tiers[2]);
  L.rank = new Float64Array(n); L.order.forEach((i, r) => { L.rank[i] = r; });
  if (L.selected && L.selected.set !== L.cur) L.selected = null;
  L.g.draw();
};
/* opacity of a speculative mark from its probability (0.5 -> 0.25, 1.0 -> 1.0) */
function specAlpha(p) { return p === null || p === undefined ? .25 : Math.max(.25, Math.min(1, .25 + 1.5 * (p - .5))); }
PointLayer.prototype.scale = function () { return Math.max(1, Math.min(2.4, Math.pow(this.g.zoom, .38))); };
/* the display offset (CSS px) of a co-located member: slot s of n on a circle of radius R around the recorded spot,
   R chosen so that neighbouring slots clear a coded disc plus a ring (about 6.6k + 2.6 px apart); 0 for a lone point */
PointLayer.prototype.offset = function (S, i, k) {
  const gi = S.co.grp[i]; if (gi < 0 || this.noOffset) return [0, 0];
  const n = S.co.groups[gi].length, a = -Math.PI / 2 + 2 * Math.PI * S.co.slot[i] / n, R = (3.3 * k + 1.3) / Math.sin(Math.PI / n);
  return [R * Math.cos(a), R * Math.sin(a)];
};
PointLayer.prototype.maxOffset = function (k) { return (3.3 * k + 1.3) / Math.sin(Math.PI / 6) + 1; };
/* drawn position of record i: [X, Y, depth, Xrecorded, Yrecorded] (CSS px), or null on the far side */
PointLayer.prototype.pos = function (S, i, G, k) {
  const xyz = S.ps.xyz, q = PROJ_ORTHO.forward(this.g, xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]); if (q[2] <= 0.02) return null;
  const X0 = G.cx + q[0] * G.r, Y0 = G.cy - q[1] * G.r, d = this.offset(S, i, k);
  return [X0 + d[0], Y0 + d[1], q[2], X0, Y0];
};
PointLayer.prototype.draw = function (x, G) {
  const L = this; L.drawn = 0; if (!L.cur) return;
  const S = L.sets[L.cur], o = L.o, k = L.scale();
  // spokes from each co-located spot to its members' drawn positions (under every mark)
  x.lineWidth = 0.8; x.strokeStyle = o.spoke || o.halo;
  for (const m of S.co.groups) {
    const p0 = L.pos(S, m[0], G, k); if (!p0) continue;
    x.beginPath(); for (const i of m) { const p = L.pos(S, i, G, k); x.moveTo(p[3], p[4]); x.lineTo(p[0], p[1]); } x.stroke();
  }
  for (const i of L.order) {
    const p = L.pos(S, i, G, k); if (!p) continue;
    const X = p[0], Y = p[1], kind = L.kind[i];
    if (kind === 0) { x.beginPath(); x.arc(X, Y, o.none * k, 0, 7); x.fillStyle = o.nc; x.fill(); }
    else if (kind === 1) {
      const r = o.ring * k;
      x.beginPath(); x.arc(X, Y, r, 0, 7); x.lineWidth = 3.2; x.strokeStyle = o.halo; x.stroke();
      x.globalAlpha = L.alpha[i]; x.lineWidth = 1.6; x.strokeStyle = L.col[i]; x.stroke(); x.globalAlpha = 1;
    } else {
      const r = o.dot * k;
      x.beginPath(); x.arc(X, Y, r + 1, 0, 7); x.fillStyle = o.shade; x.fill();
      x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = L.col[i]; x.fill();
    }
    L.drawn++;
  }
  const mark = (pt, accent) => {
    const p = L.pos(S, pt.i, G, k); if (!p) return null;
    const X = p[0], Y = p[1], r = o.dot * k + (accent ? 5.5 : 4.5);
    x.beginPath(); x.arc(X, Y, r, 0, 7); x.lineWidth = 3.4; x.strokeStyle = o.shade; x.stroke();
    x.lineWidth = accent ? 1.9 : 1.3; x.strokeStyle = accent ? o.accent : o.hover; x.stroke();
    return [X, Y, r];
  };
  if (L.hover && L.hover.set === L.cur) mark(L.hover, false);
  if (L.selected && L.selected.set === L.cur) {
    const m = mark(L.selected, true);
    if (m) {   // the one label on the globe: the open society's name
      const name = S.recs[L.selected.i].n; x.font = "600 12px 'Segoe UI',system-ui,sans-serif"; x.textBaseline = "middle";
      const w = x.measureText(name).width, lx = Math.min(m[0] + m[2] + 6, G.cx * 2 - w - 8);
      x.fillStyle = o.labelBg; x.fillRect(lx - 4, m[1] - 9, w + 8, 18); x.fillStyle = o.labelInk; x.fillText(name, lx, m[1] + .5);
    }
  }
};
/* nearest drawn point within reach (CSS px in the canvas) */
PointLayer.prototype.pick = function (sx, sy, pointerType) {
  const L = this; if (!L.cur) return null;
  const S = L.sets[L.cur], g = L.g, G = g.geom(), rad = (pointerType === "touch" || pointerType === "pen") ? L.o.pickTouch : L.o.pickMouse;
  const k = L.scale(), reach = rad + L.maxOffset(k);   // a co-located member may be drawn up to maxOffset px from its spot
  const px = (sx - G.cx) / G.r, py = -(sy - G.cy) / G.r; if (Math.hypot(px, py) > 1 + reach / G.r) return null;
  const c = PROJ_ORTHO.inverse(g, px, py), radDeg = Math.min(180, 1.5 * reach / (G.r * Math.max(.1, c[2])) / D2R + 1e-6);
  let best = null;
  S.ps.query(c[0], c[1], radDeg, i => {
    const p = L.pos(S, i, G, k); if (!p) return;
    const d = Math.hypot(p[0] - sx, p[1] - sy);
    // the nearest drawn mark wins; a coded or speculative mark wins over a not-coded dot at the same distance, and an
    // exact tie goes to the mark drawn on top (later in the draw order), never to grid order
    const score = d - (L.kind[i] ? .5 : 0) - L.rank[i] * 1e-9;
    if (d <= rad && (!best || score < best.score)) best = { set: L.cur, i, d, score };
  });
  return best;
};
PointLayer.prototype.setHover = function (pt) {
  const a = this.hover; if ((!a && !pt) || (a && pt && a.set === pt.set && a.i === pt.i)) return;
  this.hover = pt ? { set: pt.set, i: pt.i } : null; this.g.draw();
};
PointLayer.prototype.setSelected = function (pt) { this.selected = pt ? { set: pt.set, i: pt.i } : null; this.g.draw(); };
/* screen position of a record (CSS px in the canvas) */
PointLayer.prototype.screen = function (set, i) {
  const S = this.sets[set], G = this.g.geom(), p = this.pos(S, i, G, this.scale());
  return p ? { x: p[0], y: p[1], vis: true, recorded: [p[3], p[4]] } : { vis: false };
};
/* the other records at exactly the same recorded coordinates (empty for a lone point) */
PointLayer.prototype.coLocated = function (set, i) {
  const S = this.sets[set], gi = S.co.grp[i]; return gi < 0 ? [] : S.co.groups[gi].filter(j => j !== i);
};

PointLayer.prototype.visiblePixels = function (cx, cy, half, scale, only) {
  const L = this, S = L.sets[L.cur], G = L.g.geom(), k = L.scale(), o = L.o, W = Math.round(2 * half * scale);
  const c = L._idc || (L._idc = document.createElement("canvas")); c.width = W; c.height = W;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.setTransform(scale, 0, 0, scale, -(cx - half) * scale, -(cy - half) * scale); x.clearRect(cx - half, cy - half, 2 * half, 2 * half);
  const col = i => { const r = (i + 1) & 255, g = ((i + 1) >> 8) & 255; return "rgb(" + r + "," + g + "," + ((r * 7 + g * 13 + 91) & 255) + ")"; };
  for (const i of (only || L.order)) {
    const p = L.pos(S, i, G, k); if (!p || Math.abs(p[0] - cx) > half + 12 || Math.abs(p[1] - cy) > half + 12) continue;
    const kind = L.kind[i]; x.beginPath();
    if (kind === 0) { x.arc(p[0], p[1], o.none * k, 0, 7); x.fillStyle = col(i); x.fill(); }
    else if (kind === 1) { x.arc(p[0], p[1], o.ring * k, 0, 7); x.lineWidth = 1.6; x.strokeStyle = col(i); x.stroke(); }
    else { x.arc(p[0], p[1], o.dot * k + 1, 0, 7); x.fillStyle = col(i); x.fill(); }
  }
  const d = x.getImageData(0, 0, W, W).data, n = {};
  for (let j = 0; j < d.length; j += 4) {
    if (d[j + 3] !== 255) continue;
    const r = d[j], g = d[j + 1]; if (((r * 7 + g * 13 + 91) & 255) !== d[j + 2]) continue;
    const i = r + 256 * g - 1; if (i >= 0) n[i] = (n[i] || 0) + 1;
  }
  return n;
};
