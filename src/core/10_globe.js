const LAND = J("payload-land");

function decodeSurface(dataUrl, w, h) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, w, h).data, ids = new Uint16Array(w * h), cov = new Uint8Array(w * h);
      for (let i = 0, j = 0; i < d.length; i += 4, j++) { ids[j] = d[i] + 256 * d[i + 1]; cov[j] = d[i + 2]; }
      res({ ids, cov, w, h });
    };
    img.onerror = rej; img.src = dataUrl;
  });
}
function sampleSurf(s, lon, lat) {
  const x = Math.floor((((lon + Math.PI) / (2 * Math.PI)) % 1 + 1) % 1 * s.w);
  const y = Math.max(0, Math.min(s.h - 1, Math.floor((Math.PI / 2 - lat) / Math.PI * s.h)));
  return s.ids[y * s.w + x];
}

function sampleSmooth(s, lon, lat) {
  const u = ((((lon + Math.PI) / (2 * Math.PI)) % 1 + 1) % 1) * s.w - .5, v = Math.max(0, Math.min(s.h - 1.001, (Math.PI / 2 - lat) / Math.PI * s.h - .5));
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, W = s.w;
  const xa = (x0 + W) % W, xb = (x0 + 1) % W, y1 = Math.min(s.h - 1, y0 + 1);
  const ids = [s.ids[y0 * W + xa], s.ids[y0 * W + xb], s.ids[y1 * W + xa], s.ids[y1 * W + xb]];
  const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
  const cv = [s.cov[y0 * W + xa], s.cov[y0 * W + xb], s.cov[y1 * W + xa], s.cov[y1 * W + xb]];
  let m = 0, best = 0, bw = -1;
  for (let k = 0; k < 4; k++) m += w[k] * cv[k] / 255;
  for (let k = 0; k < 4; k++) if (ids[k]) {
    let t = 0; for (let j = 0; j < 4; j++) if (ids[j] === ids[k]) t += w[j];
    if (t > bw) { bw = t; best = ids[k]; }
  }
  return m < .5 ? 0 : best;
}

const GLOBE_VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const GLOBE_FS = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uIds;uniform vec2 uTex;uniform vec3 uDisc;uniform vec2 uRot;uniform float uDpr;uniform float uSheen;
uniform vec3 uOceanA;uniform vec3 uOceanB;uniform vec3 uLand;uniform vec3 uSheenCol;uniform vec4 uSheenGeom;uniform float uBorder;
out vec4 o;
const float PI=3.141592653589793;
vec2 geo(vec2 l){float q=dot(l,l);float z=sqrt(max(0.,1.-q));
 float sinLat=l.y*cos(uRot.y)+z*sin(uRot.y);float lat=asin(clamp(sinLat,-1.,1.));
 float dl=atan(l.x,z*cos(uRot.y)-l.y*sin(uRot.y));return vec2(uRot.x+dl,lat);}
int idT(int x,int y){vec4 t=texelFetch(uIds,ivec2(x,y),0);return int(t.r*255.+.5)+256*int(t.g*255.+.5);}
float cvT(int x,int y){return texelFetch(uIds,ivec2(x,y),0).b;}
int idAt(vec2 l){if(dot(l,l)>1.)return 0;vec2 g=geo(l);
 float u=fract((g.x+PI)/(2.*PI))*uTex.x-.5,v=clamp((PI*.5-g.y)/PI*uTex.y-.5,0.,uTex.y-1.001);
 int W=int(uTex.x),x0=int(floor(u)),y0=int(floor(v));float fx=u-float(x0),fy=v-float(y0);
 int xa=x0<0?W-1:x0,xb=x0+1>=W?0:x0+1,y1=min(int(uTex.y)-1,y0+1);
 int i0=idT(xa,y0),i1=idT(xb,y0),i2=idT(xa,y1),i3=idT(xb,y1);
 float w0=(1.-fx)*(1.-fy),w1=fx*(1.-fy),w2=(1.-fx)*fy,w3=fx*fy;
 float m=w0*cvT(xa,y0)+w1*cvT(xb,y0)+w2*cvT(xa,y1)+w3*cvT(xb,y1);
 if(m<.5)return 0;
 float t0=i0==0?-1.:w0+(i1==i0?w1:0.)+(i2==i0?w2:0.)+(i3==i0?w3:0.);
 float t1=i1==0?-1.:w1+(i0==i1?w0:0.)+(i2==i1?w2:0.)+(i3==i1?w3:0.);
 float t2=i2==0?-1.:w2+(i0==i2?w0:0.)+(i1==i2?w1:0.)+(i3==i2?w3:0.);
 float t3=i3==0?-1.:w3+(i0==i3?w0:0.)+(i1==i3?w1:0.)+(i2==i3?w2:0.);
 int b=i0;float bw=t0;if(t1>bw){b=i1;bw=t1;}if(t2>bw){b=i2;bw=t2;}if(t3>bw){b=i3;}
 return b;}
void main(){
 vec2 frag=gl_FragCoord.xy;float R=uDisc.z;
 vec2 l=(frag-uDisc.xy)/R;float d=length(l);
 if(d>1.){
  float w=uSheenGeom.w*uDpr/R;float a=uSheen*uSheenGeom.z*(1.-smoothstep(1.,1.+w,d));
  o=vec4(uSheenCol*a,a);return;}
 float z=sqrt(max(0.,1.-d*d));
 int id=idAt(l);
 vec3 c;
 if(id==0){c=mix(uOceanB,uOceanA,pow(z,.6));}
 else{
  c=uLand;
  float px=1./R*uDpr;
  int ix=idAt(l+vec2(px,0.)),iy=idAt(l+vec2(0.,px));
  if((ix!=id)||(iy!=id))c*=uBorder;
  c*=.80+.20*z;
 }
 float f=pow(1.-z,uSheenGeom.x)*uSheenGeom.y;
 float band=smoothstep(1.-uSheenGeom.w*2.5*uDpr/R,1.,d);
 c+=uSheen*uSheenCol*(f*.65+band*f*.9);
 float aa=1.-smoothstep(1.-1.2*uDpr/R,1.,d);
 o=vec4(c*aa,aa);
}`;

function Globe(canvas, overlay, opts) {
  const g = this;
  g.canvas = canvas; g.overlay = overlay; g.opts = opts;
  g.lon = (opts.lon0 || 10) * Math.PI / 180; g.lat = (opts.lat0 || 18) * Math.PI / 180; g.zoom = 1;
  g.sheen = opts.sheen !== false; g.spin = !!opts.spin; g.frames = 0; g.path = null;
  g.onTap = null; g.onHover = null; g.onView = null; g.points = null;
  g.fit = opts.fit || (() => { const w = canvas.clientWidth, h = canvas.clientHeight; return { cx: w / 2, cy: h / 2, r: Math.min(w, h) * 0.44 }; });
  g.ready = decodeSurface(LAND.surface, ...LAND.dimensions).then(vis => { g.vis = vis; g._init(); g._bind(); g.draw(); return g; });
}
Globe.prototype._init = function () {
  const g = this, force2d = /[?&]force2d=1/.test(location.search);

  // (asked on a throwaway canvas, so the globe canvas can still get a 2D context)
  const probe = force2d ? null : document.createElement("canvas").getContext("webgl2");
  const fits = !!probe && probe.getParameter(probe.MAX_TEXTURE_SIZE) >= g.vis.w;
  if (probe) { const ext = probe.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); }
  const gl = fits ? g.canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true }) : null;
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, GLOBE_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, GLOBE_FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const rgba = new Uint8Array(g.vis.w * g.vis.h * 4);
    for (let i = 0; i < g.vis.ids.length; i++) { rgba[i * 4] = g.vis.ids[i] & 255; rgba[i * 4 + 1] = g.vis.ids[i] >> 8; rgba[i * 4 + 2] = g.vis.cov[i]; rgba[i * 4 + 3] = 255; }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, g.vis.w, g.vis.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    const u = {}; for (const n of ["uIds", "uTex", "uDisc", "uRot", "uDpr", "uSheen", "uOceanA", "uOceanB", "uLand", "uSheenCol", "uSheenGeom", "uBorder"]) u[n] = gl.getUniformLocation(p, n);
    gl.uniform1i(u.uIds, 0); gl.uniform2f(u.uTex, g.vis.w, g.vis.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    g.gl = gl; g.u = u; g.prog = p; g.path = "webgl2";
  } else { g.ctx2d = g.canvas.getContext("2d"); g.path = "canvas2d"; }
};
Globe.prototype.geom = function () { const f = this.fit(); return { cx: f.cx, cy: f.cy, r: f.r * this.zoom }; };
Globe.prototype.resize = function () {
  const dpr = Math.min(2, window.devicePixelRatio || 1), c = this.canvas;
  const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  if (this.overlay && (this.overlay.width !== w || this.overlay.height !== h)) { this.overlay.width = w; this.overlay.height = h; }
  this.dpr = dpr;
};
Globe.prototype.draw = function () {
  if (!this.vis) return; if (this._raf) return;
  this._raf = requestAnimationFrame(() => { this._raf = null; this._render(); });
};
const rgbF = h => hex2rgb(h).map(x => x / 255);
Globe.prototype._render = function () {
  const g = this, o = g.opts; g.resize();
  if (Math.abs(g.lon) > Math.PI) g.lon = Math.atan2(Math.sin(g.lon), Math.cos(g.lon));
  const G = g.geom(), dpr = g.dpr;
  if (g.path === "webgl2") {
    const gl = g.gl, u = g.u; gl.useProgram(g.prog);
    gl.viewport(0, 0, g.canvas.width, g.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3f(u.uDisc, G.cx * dpr, g.canvas.height - G.cy * dpr, G.r * dpr);
    gl.uniform2f(u.uRot, g.lon, g.lat); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uSheen, g.sheen ? 1 : 0);
    gl.uniform3fv(u.uOceanA, rgbF(o.oceanA)); gl.uniform3fv(u.uOceanB, rgbF(o.oceanB)); gl.uniform3fv(u.uLand, rgbF(o.land || o.noLayer));
    gl.uniform3fv(u.uSheenCol, rgbF(o.sheenCol)); gl.uniform4f(u.uSheenGeom, o.sheenPow || 3, o.sheenGain || .35, o.haloGain || .10, o.haloPx || 3);
    gl.uniform1f(u.uBorder, o.border || .55);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else g._render2d(G, dpr);
  // the point layer draws on the overlay canvas (both paths)
  const ov = g.overlay;
  if (ov) { const x = ov.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, ov.width, ov.height); x.setTransform(dpr, 0, 0, dpr, 0, 0); if (g.points) g.points.draw(x, G); }
  g.frames++;
  if (g.spin && !g._drag && !g._over && !g.hold) { g.lon += 0.0016; g.draw(); }
};
/* Canvas2D path: the same image, computed per pixel at half resolution. */
Globe.prototype._render2d = function (G, dpr) {
  const g = this, o = g.opts, x = g.ctx2d, W = g.canvas.width, H = g.canvas.height, R = G.r * dpr, cx = G.cx * dpr, cy = G.cy * dpr;
  x.clearRect(0, 0, W, H);
  const s = 2, size = Math.ceil((2 * R + 16) / s), img = x.createImageData(size, size), d = img.data;
  const oA = hex2rgb(o.oceanA), oB = hex2rgb(o.oceanB), sc = hex2rgb(o.sheenCol), land = hex2rgb(o.land || o.noLayer);
  const cl = Math.cos(g.lat), sl = Math.sin(g.lat);
  const idAt = (lx, ly) => { const q = lx * lx + ly * ly; if (q > 1) return 0; const z = Math.sqrt(1 - q); const lat = Math.asin(Math.max(-1, Math.min(1, ly * cl + z * sl))); const lon = g.lon + Math.atan2(lx, z * cl - ly * sl); return sampleSmooth(g.vis, lon, lat); };
  const x0 = cx - R - 8, y0 = cy - R - 8;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const sx = x0 + px * s + s / 2, sy = y0 + py * s + s / 2, lx = (sx - cx) / R, ly = -(sy - cy) / R, dd = Math.hypot(lx, ly), j = (py * size + px) * 4;
    if (dd > 1) { const w = (o.haloPx || 3) * dpr / R, a = g.sheen ? (o.haloGain || .1) * (1 - Math.min(1, Math.max(0, (dd - 1) / w))) : 0; d[j] = sc[0] * a; d[j + 1] = sc[1] * a; d[j + 2] = sc[2] * a; d[j + 3] = 255 * a; continue; }
    const z = Math.sqrt(1 - dd * dd), id = idAt(lx, ly); let c;
    if (!id) { const t = Math.pow(z, .6); c = [oB[0] + (oA[0] - oB[0]) * t, oB[1] + (oA[1] - oB[1]) * t, oB[2] + (oA[2] - oB[2]) * t]; }
    else {
      c = land.slice();
      const ix = idAt(lx + s / R, ly), iy = idAt(lx, ly + s / R);
      if (ix !== id || iy !== id) c = c.map(k => k * (o.border || .55));
      c = c.map(k => k * (.8 + .2 * z));
    }
    if (g.sheen) { const f = Math.pow(1 - z, o.sheenPow || 3) * (o.sheenGain || .35), band = Math.min(1, Math.max(0, (dd - (1 - (o.haloPx || 3) * 2.5 * dpr / R)) / ((o.haloPx || 3) * 2.5 * dpr / R))); c = c.map((k, i) => k + sc[i] * (f * .65 + band * f * .9)); }
    d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
  }
  const t = document.createElement("canvas"); t.width = size; t.height = size; t.getContext("2d").putImageData(img, 0, 0);
  x.imageSmoothingEnabled = true; x.save(); x.beginPath(); x.arc(cx, cy, R + 8 * dpr, 0, Math.PI * 2); x.clip(); x.drawImage(t, x0, y0, size * s, size * s); x.restore();
};
Globe.prototype.project = function (lonDeg, latDeg) {
  const G = this.geom(), lon = lonDeg * Math.PI / 180, lat = latDeg * Math.PI / 180, dl = lon - this.lon;
  const cosc = Math.sin(this.lat) * Math.sin(lat) + Math.cos(this.lat) * Math.cos(lat) * Math.cos(dl);
  const x = Math.cos(lat) * Math.sin(dl), y = Math.cos(this.lat) * Math.sin(lat) - Math.sin(this.lat) * Math.cos(lat) * Math.cos(dl);
  return { x: G.cx + x * G.r, y: G.cy - y * G.r, vis: cosc > 0.05 };
};
/* Screen point (CSS px in the canvas) -> {lon, lat} in radians, or null outside the disc. */
Globe.prototype.invert = function (sx, sy) {
  const G = this.geom(), lx = (sx - G.cx) / G.r, ly = -(sy - G.cy) / G.r, q = lx * lx + ly * ly; if (q > 1) return null;
  const z = Math.sqrt(1 - q), cl = Math.cos(this.lat), sl = Math.sin(this.lat);
  return { lat: Math.asin(Math.max(-1, Math.min(1, ly * cl + z * sl))), lon: this.lon + Math.atan2(lx, z * cl - ly * sl) };
};
/* Zoom, optionally keeping the place under (sx, sy) under the pointer. */
Globe.prototype.zoomTo = function (z, sx, sy) {
  const before = (sx !== undefined && this.opts.zoomToCursor) ? this.invert(sx, sy) : null;
  this.zoom = Math.max(.7, Math.min(this.opts.maxZoom || 6, z));
  if (before) for (let k = 0; k < 4; k++) {
    const after = this.invert(sx, sy); if (!after) break;
    this.lon += before.lon - after.lon; this.lat = Math.max(-1.3, Math.min(1.3, this.lat + before.lat - after.lat));
  }
  if (this.onView) this.onView();
  this.draw();
};
/* Cancel any in-flight flyToLL animation so user drag/wheel takes control immediately. */
Globe.prototype.stopFly = function () {
  if (this._fly) { cancelAnimationFrame(this._fly); this._fly = null; }
};

Globe.prototype.flyToLL = function (lonDeg, latDeg, instant, zoom) {
  const g = this, D = Math.PI / 180, tl = lonDeg * D, tt = Math.max(-1.3, Math.min(1.3, latDeg * D)), z1 = zoom ? Math.max(.7, Math.min(g.opts.maxZoom || 6, zoom)) : g.zoom;
  g.stopFly();
  let dl = tl - g.lon; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
  const done = () => { if (g.onView) g.onView(); };
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) { g.lon = tl; g.lat = tt; g.zoom = z1; done(); g.draw(); return; }
  const l0 = g.lon, a0 = g.lat, z0 = g.zoom, t0 = performance.now(), dur = 600;
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; g.lon = l0 + dl * e; g.lat = a0 + (tt - a0) * e; g.zoom = z0 * Math.pow(z1 / z0, e); done(); g.draw(); if (k < 1) g._fly = requestAnimationFrame(step); else g._fly = null; };
  g._fly = requestAnimationFrame(step);
};
Globe.prototype._bind = function () {
  const g = this, c = g.overlay || g.canvas;
  const ptrs = new Map();          // pointerId -> {x, y} (client px) of every pointer currently down on the globe
  let drag = null, pinch = null, moved = 0, tapOk = false;
  const local = (x, y) => { const r = c.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  const startDrag = p => { drag = { x: p.x, y: p.y, lon: g.lon, lat: g.lat }; pinch = null; };
  const startPinch = () => {
    const [a, b] = [...ptrs.values()];
    pinch = { d0: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), z0: g.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null;
  };
  g.pointerState = () => ({ pointers: ptrs.size, mode: pinch ? "pinch" : drag ? "rotate" : "idle", drag_from: drag ? [Math.round(drag.x * 10) / 10, Math.round(drag.lon * 1e5) / 1e5] : null });
  c.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;   // ignore secondary mouse buttons (prevents sticky drag)
    if (ptrs.size >= 2 || ptrs.has(e.pointerId)) return;      // a third finger is ignored
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    try { c.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointer */ }
    g._drag = true; g.spin = false; g.stopFly();
    if (e.pointerType === "mouse") c.style.cursor = "grabbing";
    if (ptrs.size === 1) { moved = 0; tapOk = true; startDrag(ptrs.get(e.pointerId)); }
    else { tapOk = false; startPinch(); }
  });
  c.addEventListener("pointermove", e => {
    const p = ptrs.get(e.pointerId);
    if (p) {
      if (e.pointerType === "mouse" && e.buttons === 0) { end(e); return; }   // button released outside canvas
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const [lx, ly] = local(mx, my), G = g.geom();
        // pan by the midpoint's travel, then zoom about the midpoint (the place under it stays under it)
        g.lon -= (mx - pinch.mx) / G.r; g.lat = Math.max(-1.3, Math.min(1.3, g.lat + (my - pinch.my) / G.r));
        pinch.mx = mx; pinch.my = my;
        g.zoomTo(pinch.z0 * d / pinch.d0, lx, ly);
      } else if (drag) {
        const G = g.geom(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
        g.lon = drag.lon - dx / G.r; g.lat = Math.max(-1.3, Math.min(1.3, drag.lat + dy / G.r));
        if (moved >= 6 && g.points) g.points.setHover(null);
        if (g.onView) g.onView(); g.draw();
      }
      return;
    }
    if (ptrs.size || e.pointerType !== "mouse") return;        // hover is for a mouse that is not dragging
    const [sx, sy] = local(e.clientX, e.clientY);
    g._over = !!g.opts.holdOnHover;
    const pt = g.points ? g.points.pick(sx, sy, e.pointerType) : null;
    if (g.points) g.points.setHover(pt);
    c.style.cursor = pt ? "pointer" : "grab";
    if (g.onHover) g.onHover(pt, e.clientX, e.clientY);
  });
  const end = e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const tap = e.type === "pointerup" && ptrs.size === 1 && tapOk && moved < 6;
    ptrs.delete(e.pointerId);
    try { if (c.hasPointerCapture && c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId); } catch (_) {}
    if (ptrs.size === 1) startDrag([...ptrs.values()][0]);     // the remaining finger rotates on from where it is
    else { drag = null; pinch = null; g._drag = false; if (e.pointerType === "mouse") c.style.cursor = "grab"; }
    if (tap) { const [sx, sy] = local(e.clientX, e.clientY); if (g.onTap) g.onTap(g.points ? g.points.pick(sx, sy, p.type) : null); }
    g.draw();
  };
  c.addEventListener("pointerup", end);
  c.addEventListener("pointercancel", end);
  c.addEventListener("lostpointercapture", end);
  addEventListener("pointerup", end);
  c.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !ptrs.size) { g._over = false; if (g.points) g.points.setHover(null); if (g.onHover) g.onHover(null); g.draw(); } });
  c.addEventListener("wheel", e => { e.preventDefault(); g.spin = false; g.stopFly(); const r = c.getBoundingClientRect(); g.zoomTo(g.zoom * Math.exp(-e.deltaY * (g.opts.zoomRate || .0012)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  addEventListener("resize", () => g.draw());
  if (window.ResizeObserver) new ResizeObserver(() => g.draw()).observe(g.canvas);
};
