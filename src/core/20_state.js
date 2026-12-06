const QS = new URLSearchParams(location.search);
function bootAtlas(APP) {
  const g = APP.globe;
  if (QS.get("still") === "1") g.spin = false;
  if (QS.get("sheen") === "0") g.sheen = false;
  window.__CA = {
    ready: false,
    path: () => g.path, frames: () => g.frames, drawn: () => APP.points.drawn,
    geom: () => { const G = g.geom(), b = g.canvas.getBoundingClientRect(); return { cx: G.cx + b.left, cy: G.cy + b.top, r: G.r }; },
    layers: () => LAYERS.map(L => ({ id: L.id, label: L.label, set: L.set })),
    layer: () => APP.layer.id,
    setLayer: id => APP.setLayer(id),
    open: (set, id) => APP.openRecord(set, id),
    state: () => ({ layer: APP.layer.id, label: APP.layer.label, open: APP.open ? { set: APP.open.set, id: SETS[APP.open.set][APP.open.i].id } : null,
      about: !document.querySelector("#about").hidden, menu: !document.querySelector("#layersPanel").hidden,
      stepName: document.querySelector("#stepName").textContent, errors: (window.__ERR || []).slice() }),
    // the counts the page shows for a layer (legend), to compare with the payload's own counts
    legendCounts: () => [...document.querySelectorAll("#legend .lg")].map(e => ({ label: e.querySelector(".lb").textContent, n: Number(e.dataset.n) })),
    pointer: () => g.pointerState ? g.pointerState() : null,
    render: () => { if (g._raf) { cancelAnimationFrame(g._raf); g._raf = null; } if (g.vis) g._render(); },
  };
  return g.ready.then(() => {
    if (QS.get("layer") && LAYER[QS.get("layer")]) APP.setLayer(QS.get("layer"));
    if (QS.get("society")) APP.openRecord("ea", QS.get("society"), true);
    if (QS.get("culture")) APP.openRecord("pulotu", QS.get("culture"), true);
    if (QS.get("about") === "1") APP.openAbout(true);
    if (QS.get("menu") === "layers") APP.openLayers(true);
    window.__CA.render();
    setTimeout(() => { window.__CA.render(); window.__CA.ready = true; }, 60);
  }).catch(err => { window.__CA.error = String(err && err.stack || err); console.error(err); });
}
