const GLOBE_SHARED = J("atlas-globe");
function sharedGlobeOptions(page) {
  const clash = Object.keys(page || {}).filter(k => k in GLOBE_SHARED.look || k in GLOBE_SHARED.view);
  if (clash.length) throw new Error("a page may not set shared globe settings: " + clash.join(", "));
  return Object.assign({ land: GLOBE_SHARED.look.noLayer }, GLOBE_SHARED.look, GLOBE_SHARED.view, page);
}
