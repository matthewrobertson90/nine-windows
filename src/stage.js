// The WebGL scene. Works in screen pixels: a pane at z = 0 is exactly as big on screen as its layout says.
import * as T from '../vendor/three.min.js';
import { CARDS, WINDOWS, HEX } from './data.js';

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}`;
const FRAG = {
  card: `precision highp float;varying vec2 u;uniform sampler2D map,bk;uniform float lit,op,dim,sheen,burn;${NOISE}
  void main(){vec4 c=gl_FrontFacing?texture2D(map,u):texture2D(bk,vec2(1.-u.x,u.y));if(c.a*op<.01)discard;vec3 k=c.rgb;
  k*=mix(.5,1.1,lit);k+=k*k*max(0.,lit-.2)*.45;k+=smoothstep(.16,0.,abs(u.x+u.y*.55-sheen))*.2*(k+.15);
  k=mix(k,vec3(dot(k,vec3(.3,.5,.2)))*vec3(.36,.38,.46),dim*.82);float a=c.a*op;
  if(burn>0.){float n=fb(u*vec2(7.,10.))*.75+(1.-u.y)*.25,e=n-burn*1.15;if(e<0.)discard;k+=vec3(1.,.82,.5)*smoothstep(.13,0.,e)*2.;}
  gl_FragColor=vec4(k,a);}`,
  window: `precision highp float;varying vec2 u;uniform sampler2D map;uniform float wake,shade,op,t,hot;${NOISE}
  void main(){vec4 c=texture2D(map,u);if(c.a*op<.01)discard;vec3 night=vec3(dot(c.rgb,vec3(.3,.5,.2)))*vec3(.26,.35,.54)+c.rgb*.2;
  float edge=u.y-wake*1.35+.18*fb(u*vec2(5.,9.)),on=smoothstep(.08,-.05,edge);
  vec3 day=c.rgb*1.12+c.rgb*c.rgb*.5;float breathe=.96+.04*sin(t*1.3+u.y*3.);day*=breathe;
  float smoke=fb(vec2(u.x*3.+sin(t*.13)*.6,u.y*5.-t*.10)),rimd=length((u-vec2(.5,.45))*vec2(1.3,1.));
  day=mix(day,day*vec3(.2,.17,.29),shade*clamp(smoothstep(.36,.62,smoke+rimd*.34)*.95+.12,0.,1.));
  vec3 k=mix(night,day,on)+vec3(1.,.86,.6)*exp(-pow(edge*14.,2.))*step(.01,wake)*step(wake,.99)*1.3;
  gl_FragColor=vec4(k*(1.+hot*.5)+hot*.06,c.a*op);}`,
  box: `precision highp float;varying vec2 u;uniform vec2 size;uniform vec3 col;uniform float fill,line,rad,op,pulse;
  void main(){vec2 p=(u-.5)*size,q=abs(p)-(size*.5-rad-1.);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
  float body=smoothstep(.7,-.7,d),ln=smoothstep(1.5,.3,abs(d+1.2)),gl=exp(-max(0.,-d)*.13)*pulse;
  gl_FragColor=vec4(mix(vec3(.018,.024,.045),col,clamp(ln*line+gl*.55,0.,1.)),op*body*clamp(fill+ln*line+gl*.5,0.,1.));}`,
  glow: 'precision mediump float;varying vec2 u;uniform vec3 col;uniform float op;void main(){float d=length(u-.5)*2.;float g=pow(max(0.,1.-d),2.2);gl_FragColor=vec4(col*g*op,1.);}',
  ray: `precision mediump float;varying vec2 u;uniform vec3 col;uniform float op,t,seed;
  void main(){float x=u.x*2.-1.,s=.5+.3*sin(x*9.+seed*31.+t*.21)+.2*sin(x*23.-seed*17.-t*.13);float a=(1.-smoothstep(.35,1.,abs(x)))*smoothstep(0.,.75,u.y)*pow(u.y,.6)*(.35+s*.9);a*=smoothstep(1.,.93,u.y);gl_FragColor=vec4(col*a*op,1.);}`,
  flame: `precision mediump float;varying vec2 u;uniform float op,t,seed;${NOISE}
  void main(){vec2 p=(u-vec2(.5,.36))*vec2(2.,1.7);p.x+=(ns(vec2(t*3.+seed*7.,p.y*2.))-.5)*.35*max(0.,p.y+.1);float w=.2*(1.-smoothstep(-.15,.75,p.y));float f=smoothstep(w,w*.2,abs(p.x))*smoothstep(-.22,-.1,p.y)*smoothstep(.8,.3,p.y);
  float g=pow(max(0.,1.-length(p*vec2(1.,.8))),3.);vec3 k=mix(vec3(1.,.42,.08),vec3(1.,.95,.72),f*smoothstep(.6,-.05,p.y))*f*1.3+vec3(1.,.5,.16)*g*.75;gl_FragColor=vec4(k*op*(.9+.1*ns(vec2(t*8.,seed))),1.);}`,
  nave: `precision highp float;varying vec2 u;uniform sampler2D moon,lights,wax;uniform vec3 cl,cc,cr;uniform float t,water,flood,cand[6],fade,calm;uniform vec2 cp[6];${NOISE}
  void main(){vec2 v=vec2(u.x,1.-u.y);float w=smoothstep(water,water+.03,v.y),dp=max(0.,v.y-water);
  vec2 rip=vec2(sin(v.y*170./(1.+dp*5.)-t*1.5+3.*ns(v*vec2(9.,30.)+t*.2)),cos(v.x*24.+t*.9))*vec2(.0032,.0016)*w*(1.+dp*3.)*(1.+flood)*calm;v+=rip;vec2 s=vec2(v.x,1.-v.y);
  vec3 m=texture2D(moon,s).rgb,l=texture2D(lights,s).rgb,x=texture2D(wax,s).rgb;l*=l;
  float lit=0.,near=1.;for(int i=0;i<6;i++){lit+=cand[i];vec2 a=(v-cp[i])*vec2(1.,.6),b=(v-vec2(cp[i].x,2.*water-cp[i].y))*vec2(1.,.4);float q=min(length(a),length(b));near=min(near,mix(smoothstep(.02,.055,q),1.,cand[i]));}
  vec3 k=m*vec3(.92,1.,1.16)*1.25+l.r*cl+l.g*cc+l.b*cr+x*near*lit*.27*(.94+.06*sin(t*7.+sin(t*3.1)));
  k=1.-exp(-k*1.25);float vg=smoothstep(1.25,.35,length((u-vec2(.5,.6))*vec2(1.,.85)));gl_FragColor=vec4(k*mix(.55,1.,vg)*fade,1.);}`,
  blit: `precision mediump float;varying vec2 u;uniform sampler2D map;void main(){gl_FragColor=vec4(texture2D(map,u).rgb+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.,1.);}`,
  dots: 'precision mediump float;varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb*pow(max(0.,1.-d),1.8)*c.a,1.);}',
};
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = { out: t => 1 - (1 - t) ** 3, io: t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, back: t => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2 };
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export class Stage {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.setClearColor(0x05070d, 1); this.r.sortObjects = true;
    this.scene = new T.Scene(); this.room = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 10, 8000);
    this.geo = new T.PlaneGeometry(1, 1); this.panes = new Map(); this.wins = new Map(); this.boxes = []; this.time = 0; this.quality = 1; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.lightNow = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.lightWant = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.candles = [0, 0, 0, 0, 0, 0]; this.candleWant = [0, 0, 0, 0, 0, 0];
    this.px = 0; this.py = 0; this.shake = 0; this.last = 0; this.avg = .0167; this.jobs = new Set();
  }
  mat(kind, uniforms, add) {
    const o = {}; for (const [k, v] of Object.entries(uniforms)) o[k] = { value: v };
    return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG[kind], uniforms: o, transparent: true, depthTest: false, depthWrite: false, side: kind === 'card' ? T.DoubleSide : T.FrontSide, blending: add ? T.AdditiveBlending : T.NormalBlending });
  }
  mesh(m, order) { const o = new T.Mesh(this.geo, m); o.renderOrder = order; (order < 0 ? this.room : this.scene).add(o); return o; }
  async load(base, onStep) {
    const tl = new T.TextureLoader(); let n = 0; const names = Object.keys(WINDOWS), total = names.length + 8 + 6;
    const tex = async p => { const t = await tl.loadAsync(base + p); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; onStep?.(++n / total); return t; };
    const img = async p => { const i = new Image(); i.src = base + p; await i.decode(); onStep?.(++n / total); return i; };
    const [wins, faces, nave] = await Promise.all([
      Promise.all(names.map(k => tex(`windows/${k}.webp`))), Promise.all(['ruby', 'sapphire', 'emerald', 'amber', 'amethyst', 'clear', 'bless', 'back'].map(k => img(`cards/${k}.webp`))),
      Promise.all(['portrait', 'landscape'].flatMap(v => ['moon', 'lights', 'wax'].map(p => tex(`nave/${v}-${p}.webp`)))),
    ]);
    this.light = await (await fetch(base + 'windows/light.json')).json(); this.map = await (await fetch(base + 'nave/map.json')).json();
    this.winTex = Object.fromEntries(names.map((k, i) => [k, wins[i]])); this.faceImg = Object.fromEntries(['ruby', 'sapphire', 'emerald', 'amber', 'amethyst', 'clear', 'bless', 'back'].map((k, i) => [k, faces[i]]));
    this.naveTex = { portrait: nave.slice(0, 3), landscape: nave.slice(3) }; [...nave].forEach(t => { t.generateMipmaps = false; t.minFilter = T.LinearFilter; });
    this.back = this.canvasTex(c => c.drawImage(this.faceImg.back, 0, 0, 256, 384)); this.faces = new Map();
    this.build();
  }
  canvasTex(draw) { const c = document.createElement('canvas'); c.width = 256; c.height = 384; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.minFilter = T.LinearMipmapLinearFilter; return t; }
  face(id, flip = false) {
    const k = id + (flip ? 'f' : ''); if (this.faces.has(k)) return this.faces.get(k);
    const c = CARDS[id], I = this.faceImg, W = 256, H = 384;
    const t = this.canvasTex(g => {
      if (c.kind === 'num') {
        const cs = flip ? [...c.c].reverse() : c.c; g.drawImage(I[cs[0]], 0, 0, W, H);
        if (cs[1]) {
          g.save(); g.beginPath(); g.moveTo(172, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(84, H); g.closePath(); g.clip(); g.clearRect(0, 0, W, H); g.drawImage(I[cs[1]], 0, 0, W, H); g.restore();
          g.lineCap = 'butt'; g.beginPath(); g.moveTo(171, 3); g.lineTo(85, H - 3); g.lineWidth = 9; g.strokeStyle = '#0d0b10'; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#4b4750'; g.stroke();
        }
        g.font = '700 178px "Grenze Gotisch"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 24; g.strokeStyle = 'rgba(12,9,16,.94)'; g.strokeText(c.n, W / 2, H / 2 + 4); g.fillStyle = '#fffaf0'; g.fillText(c.n, W / 2, H / 2 + 4);
        if (c.n === 6 || c.n === 9) { g.fillRect(W / 2 - 24, H / 2 + 82, 48, 8); }
      } else if (c.kind === 'bless') {
        g.drawImage(I.bless, 0, 0, W, H); g.save(); g.beginPath(); g.arc(128, 164, 91, 0, 7); g.clip(); const im = this.winTex[c.src].image; g.drawImage(im, 0, 350, 640, 640, 34, 70, 188, 188); g.restore(); g.lineWidth = 5; g.strokeStyle = '#0d0b10'; g.beginPath(); g.arc(128, 164, 91, 0, 7); g.stroke();
        g.font = '700 46px "Grenze Gotisch"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1608'; g.fillText(WINDOWS[c.src].name, 128, 330);
      } else {
        g.drawImage(I.clear, 0, 0, W, H); g.translate(128, 192); g.fillStyle = c.kind === 'open' ? '#5a4a86' : '#c08a1e'; g.strokeStyle = '#1a1410'; g.lineWidth = 5; g.beginPath();
        if (c.kind === 'open') { for (const s of [-1, 1]) { g.moveTo(s * 12, -26); g.lineTo(s * 44, 0); g.lineTo(s * 12, 26); } g.lineWidth = 12; g.strokeStyle = '#5a4a86'; g.stroke(); }
        else { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 15 : 50; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); }
      }
    });
    this.faces.set(k, t); return t;
  }
  build() {
    this.nave = this.mesh(this.mat('nave', { moon: null, lights: null, wax: null, cl: new T.Vector3(), cc: new T.Vector3(), cr: new T.Vector3(), t: 0, water: .35, flood: 0, calm: 1, cand: this.candles, cp: Array.from({ length: 6 }, () => new T.Vector2()), fade: 0 }), -100);
    this.nave.material.transparent = false; this.rays = Array.from({ length: 9 }, (_, i) => { const m = this.mesh(this.mat('ray', { col: new T.Vector3(1, 1, 1), op: 0, t: 0, seed: i * .37 }, true), -20); m.visible = false; return m; });
    this.halos = Array.from({ length: 9 }, () => { const m = this.mesh(this.mat('glow', { col: new T.Vector3(1, 1, 1), op: 0 }, true), -30); m.visible = false; return m; });
    this.flames = this.candles.map((_, i) => { const m = this.mesh(this.mat('flame', { op: 0, t: 0, seed: i * 1.7 }, true), -10); m.visible = false; return m; });
    // The room is soft and slow to draw, so it goes to a small buffer that the sharp glass is laid over.
    this.rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
    this.blit = this.mesh(this.mat('blit', { map: this.rt.texture }), 0); this.blit.renderOrder = -200; this.blit.material.transparent = false;
    // Dark leaded panes that wait in the wall until a woken window takes their place.
    const c = document.createElement('canvas'); c.width = 160; c.height = 320; const g2 = c.getContext('2d'); g2.beginPath(); g2.moveTo(1, 319); g2.lineTo(1, 138); g2.arc(159, 138, 158, Math.PI, Math.PI * 4 / 3); g2.arc(1, 138, 158, -Math.PI / 3, 0); g2.lineTo(159, 319); g2.closePath(); g2.clip();
    for (let y = -1; y < 13; y++) for (let x = -1; x < 6; x++) { const X = x * 32 + (y & 1) * 16, Y = y * 27, v = 90 + ((x * 7 + y * 13) % 5) * 16; g2.fillStyle = `rgb(${v * .7},${v * .85},${v * 1.25})`; g2.beginPath(); g2.moveTo(X, Y - 27); g2.lineTo(X + 16, Y); g2.lineTo(X, Y + 27); g2.lineTo(X - 16, Y); g2.fill(); g2.lineWidth = 3; g2.strokeStyle = '#06070c'; g2.stroke(); } g2.lineWidth = 10; g2.strokeStyle = '#090b12'; g2.stroke();
    const bt = new T.CanvasTexture(c); bt.colorSpace = T.NoColorSpace; this.blanks = Array.from({ length: 9 }, () => this.mesh(this.mat('window', { map: bt, wake: 0, shade: 0, op: 1, t: 0, hot: 0 }), 1));
    for (const id of Object.keys(WINDOWS)) { const m = this.mesh(this.mat('window', { map: this.winTex[id], wake: 0, shade: 0, op: 0, t: 0, hot: 0 }), 5); m.visible = false; this.wins.set(id, { id, m, x: 0, y: 0, w: 10, z: 0, op: 0, wake: 0, shade: 0, hot: 0, hotWant: 0 }); }
    // One pool drives every spark; the first 90 are the dust that hangs in the light.
    const N = this.N = 620, g = new T.BufferGeometry(); this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.siz = new Float32Array(N); this.sp = Array.from({ length: N }, () => ({ life: 0 })); this.next = 90;
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('color4', new T.BufferAttribute(this.col, 4)); g.setAttribute('siz', new T.BufferAttribute(this.siz, 1));
    this.dots = new T.Points(g, new T.ShaderMaterial({ vertexShader: 'attribute vec4 color4;attribute float siz;varying vec4 c;uniform float dpr;void main(){c=color4;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=siz*dpr;}', fragmentShader: FRAG.dots, uniforms: { dpr: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending })); this.dots.frustumCulled = false; this.dots.renderOrder = 900; this.scene.add(this.dots);
  }
  resize(w, h) {
    this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.quality); const rs = Math.min(1, 1100 / Math.max(w, h)) * Math.max(.6, this.quality); this.rt.setSize(Math.round(w * rs), Math.round(h * rs)); this.blit.scale.set(w, h, 1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.camZ = h / 2 / Math.tan(Math.PI / 12); this.cam.position.set(0, 0, this.camZ); this.cam.updateProjectionMatrix();
    this.dots.material.uniforms.dpr.value = this.r.getPixelRatio();
    const v = this.view = w / h < .85 ? 'portrait' : 'landscape', M = this.map[v], ar = M.aspect, u = this.nave.material.uniforms;
    // Cover the screen, anchored to the top so the windows are always in view.
    // Shorter phones slide the picture up a little to win back space for the rows.
    const up = v === 'portrait' && h / w < 2.12 ? h * .036 : 0; let iw = w, ih = w / ar; if (ih < h + up) { ih = h + up; iw = ih * ar; } const ox = (w - iw) / 2, oy = v === 'portrait' ? -up : Math.min(0, (h - ih) * .25);
    this.nav = { iw, ih, ox, oy }; this.nave.scale.set(iw, ih, 1); this.nave.position.set(ox + iw / 2 - w / 2, h / 2 - oy - ih / 2, 0);
    [u.moon.value, u.lights.value, u.wax.value] = this.naveTex[v]; u.water.value = M.water; u.calm.value = v === 'portrait' ? .8 : .2; M.candles.forEach((c, i) => u.cp.value[i].set(c[0], c[1]));
    const at = ([x, y]) => [ox + x * iw, oy + y * ih];
    this.gallery = M.windows.map(([x, y0, x1, y1]) => { const [a, b] = at([x, y0]), [c, d] = at([x1, y1]); return { x: a, y: (b + d) / 2, w: (c - a) * 2 * 1.02, h: (b - d) * 1.02 }; });
    this.candleAt = M.candles.map(at); const cs = iw * (v === 'portrait' ? .13 : .06);
    this.flames.forEach((f, i) => { const [x, y] = this.candleAt[i]; this.put(f, x, y - cs * .14, cs, cs); });
    this.blanks.forEach((m, i) => { const g = this.gallery[i]; this.put(m, g.x, g.y, g.w, g.h); }); this.rays.forEach((m, i) => { const g = this.gallery[i], len = h * .75, lean = (i - 4) * .05; this.put(m, g.x + lean * len * .5, g.y + len * .46, g.w * 3.1, len); m.rotation.z = lean; }); this.halos.forEach((m, i) => { const g = this.gallery[i]; this.put(m, g.x, g.y, g.w * 5, g.h * 2.6); });
    this.seedDust();
  }
  put(m, x, y, w, h, z = 0) { m.position.set(x - this.w / 2, this.h / 2 - y, z); m.scale.set(w, h, 1); }
  seedDust() { for (let i = 0; i < 90; i++) this.sp[i] = { dust: true, x: Math.random() * this.w, y: Math.random() * this.h, vx: (Math.random() - .5) * 5, vy: -2 - Math.random() * 5, s: 1.5 + Math.random() * 3.5, p: Math.random() * 6 }; }
  // --- card panes ---
  pane(id) {
    let p = this.panes.get(id); if (p) return p;
    const m = this.mesh(this.mat('card', { map: this.face(id), bk: this.back, lit: .75, op: 0, dim: 0, sheen: -1, burn: 0 }), 100);
    p = { id, m, x: 0, y: 0, z: 0, w: 40, rz: 0, ry: Math.PI, op: 0, lit: .75, dim: 0, litWant: .75, dimWant: 0, burn: 0, tx: 0, ty: 0, order: 100 }; this.panes.set(id, p); return p;
  }
  // Glide a pane to a place on screen. lift arcs it towards the camera on the way.
  move(id, to, { dur = 460, delay = 0, lift = 40, curve = ease.out } = {}) {
    const p = this.pane(id), from = { x: p.x, y: p.y, w: p.w, rz: p.rz, ry: p.ry, op: p.op }; p.tw?.(); if (p.op < .02) { from.x = to.fromX ?? from.x; from.y = to.fromY ?? from.y; }
    if (to.flip != null && to.flip !== p.flip) { p.flip = to.flip; p.m.material.uniforms.map.value = this.face(id, to.flip); }
    const goal = { x: to.x, y: to.y, w: to.w, rz: to.rz || 0, ry: to.ry || 0, op: to.op ?? 1 }, order = to.order ?? 100;
    if (Object.keys(goal).every(k => Math.abs(goal[k] - from[k]) < .01)) { p.order = order; return Promise.resolve(); }
    p.burn = 0; const far = Math.hypot(goal.x - from.x, goal.y - from.y);
    return new Promise(done => {
      const start = this.time * 1000 + delay; let dead = false;
      const step = () => { if (dead) return true; const k = clamp((this.time * 1000 - start) / (this.calm ? 120 : dur)); if (k <= 0) return false; const e = curve(k); for (const q in goal) p[q] = mix(from[q], goal[q], e); p.z = Math.sin(k * Math.PI) * lift * clamp(far / 200, .15, 1.4); p.order = k < 1 ? 400 + order : order; if (k >= 1) { p.z = 0; p.tw = null; done(); return true; } return false; };
      this.jobs.add(step); p.tw = () => { dead = true; done(); };
    });
  }
  burn(id, delay = 0, dur = 620) { const p = this.pane(id); return this.anim(dur, k => { p.burn = k; if (k >= 1) { p.op = 0; p.burn = 0; } }, delay); }
  anim(dur, fn, delay = 0) { return new Promise(done => { const s = this.time * 1000 + delay; this.jobs.add(() => { const k = clamp((this.time * 1000 - s) / dur); if (this.time * 1000 < s) return false; fn(k); if (k >= 1) { done(); return true; } return false; }); }); }
  wait(ms) { return this.anim(this.calm ? ms * .4 : ms, () => {}); }
  // --- windows ---
  setWindow(id, to, { dur = 900, delay = 0, wake, shade, instant } = {}) {
    const o = this.wins.get(id), f = { x: o.x, y: o.y, w: o.w, op: o.op, wake: o.wake, shade: o.shade }; if (f.op < .02) { f.x = to.x; f.y = to.y; f.w = to.w; }
    const g = { ...f, ...to, wake: wake ?? f.wake, shade: shade ?? f.shade }, tag = o.tag = {}; o.order = to.order ?? 5;
    if (instant) { Object.assign(o, g); return Promise.resolve(); }
    return this.anim(dur, k => { if (o.tag !== tag) return; const e = ease.io(k); for (const q in g) if (q !== 'order') o[q] = mix(f[q], g[q], e); o.z = Math.sin(k * Math.PI) * 60 * (Math.abs(g.x - f.x) + Math.abs(g.y - f.y) > 30); }, delay);
  }
  // Colour the room from whichever gallery windows are awake.
  lightRoom(list, candles) {
    this.lightWant = [0, 1, 2].map(g => { const c = [0, 0, 0]; for (let i = g * 3; i < g * 3 + 3; i++) { const a = list[i]; if (!a) continue; const L = this.light[a.id], k = (a.mend ? .62 : .3); for (let j = 0; j < 3; j++) c[j] += (L[j] / Math.max(...L)) ** 2.6 * k * .95; } return c; });
    this.rayWant = Array.from({ length: 9 }, (_, i) => list[i] ? { c: this.light[list[i].id], k: list[i].mend ? .34 : .13 } : null); this.candleWant = [0, 1, 2, 3, 4, 5].map(i => i < candles ? 1 : 0);
  }
  boxAt(i, o) {
    let b = this.boxes[i]; if (!b) { b = this.boxes[i] = this.mesh(this.mat('box', { size: new T.Vector2(1, 1), col: new T.Vector3(1, 1, 1), fill: .5, line: .5, rad: 6, op: 1, pulse: 0 }), 0); }
    const u = b.material.uniforms; b.visible = !!o; if (!o) return; this.put(b, o.x, o.y, o.w, o.h); u.size.value.set(o.w, o.h); u.rad.value = o.rad ?? 5; u.fill.value = o.fill ?? .5; u.line.value = o.line ?? .5; u.op.value = o.op ?? 1; u.col.value.set(...(o.col || [.6, .66, .8])); b.pulse = o.pulse || 0; b.renderOrder = o.order ?? 0;
  }
  // --- sparks ---
  spark(x, y, col, n = 14, { speed = 120, to, life = .9, size = 7, spread = 10, up = 0 } = {}) {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (.25 + Math.random()); this.sp[this.next] = { life: life * (.6 + Math.random() * .7), age: 0, x: x + (Math.random() - .5) * spread, y: y + (Math.random() - .5) * spread, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, s: size * (.5 + Math.random()), c: col, to }; if (++this.next >= this.N) this.next = 90; }
  }
  frame(now) {
    const raw = (now - (this.last || now)) / 1000; this.last = now; const dt = Math.min(raw, .05); this.time += dt; const t = this.time;
    // Drop resolution on devices that can't keep up.
    // Browsers slow down covered or unfocused tabs, so only trust timings from a focused one, and win sharpness back later.
    if (!document.hasFocus() || raw > .12 || t < 3) { this.avg = .0167; this.since = t; } else {
      this.avg = mix(this.avg, raw, .03); const held = t - (this.since || 0), step = q => { this.quality = q; this.since = t; this.avg = .0167; this.resize(this.w, this.h); };
      if (held > 2.5 && this.avg > .0235 && this.quality > .5) step(this.quality * .84); else if (held > 20 && this.avg < .0175 && this.quality < 1 && !this.raised) { this.raised = true; step(Math.min(1, this.quality / .84)); }
    }
    for (const j of [...this.jobs]) if (j()) this.jobs.delete(j);
    const u = this.nave.material.uniforms; u.t.value = t; u.fade.value = Math.min(1, u.fade.value + dt * .9);
    const ln = this.lightNow, k = 1 - Math.exp(-dt * 1.8); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ln[i][j] += (this.lightWant[i][j] - ln[i][j]) * k; u.cl.value.set(...ln[0]); u.cc.value.set(...ln[1]); u.cr.value.set(...ln[2]);
    for (let i = 0; i < 6; i++) { this.candles[i] += (this.candleWant[i] - this.candles[i]) * k; const f = this.flames[i], q = f.material.uniforms; f.visible = this.candles[i] > .01; q.op.value = this.candles[i]; q.t.value = t; }
    for (let i = 0; i < 9; i++) { const w = this.rayWant?.[i], r = this.rays[i].material.uniforms, h = this.halos[i].material.uniforms; const want = w ? w.k : 0; r.op.value += (want - r.op.value) * k; h.op.value += (want * .9 - h.op.value) * k; r.t.value = t; if (w) { r.col.value.set(...w.c); h.col.value.set(...w.c); } this.rays[i].visible = this.halos[i].visible = r.op.value > .004; }
    this.nave.position.x = this.nav.ox + this.nav.iw / 2 - this.w / 2 + this.px * 0;
    for (const o of this.wins.values()) { const q = o.m.material.uniforms; o.m.visible = o.op > .01; if (!o.m.visible) continue; o.hot += (o.hotWant - o.hot) * (1 - Math.exp(-dt * 9)); this.put(o.m, o.x, o.y, o.w, o.w * 2, o.z); q.wake.value = o.wake; q.shade.value = o.shade; q.op.value = o.op; q.t.value = t + o.id.length; q.hot.value = o.hot * (.75 + .25 * Math.sin(t * 5)); o.m.renderOrder = o.order + (o.z > 1 ? 500 : 0); }
    const f1 = 1 - Math.exp(-dt * 12);
    for (const p of this.panes.values()) {
      const q = p.m.material.uniforms; p.m.visible = p.op > .01; if (!p.m.visible) continue;
      p.lit += (p.litWant - p.lit) * f1; p.dim += (p.dimWant - p.dim) * f1; const m = p.m; this.put(m, p.x, p.y, p.w, p.w * 1.5, p.z + (p.held ? 40 : 0));
      const wob = this.calm ? 0 : 1; m.rotation.set((p.tx || 0) + Math.sin(t * .9 + p.id) * .02 * wob, p.ry + (p.ty || 0) + Math.sin(t * .7 + p.id * 2) * .03 * wob, p.rz); m.renderOrder = p.held ? 800 : p.order;
      q.lit.value = p.lit; q.op.value = p.op; q.dim.value = p.dim; q.burn.value = p.burn; q.sheen.value = p.lit > .9 ? ((t * .45 + p.id * .13) % 2.6) - .4 : -.4 + (p.ty || 0) * 4;
    }
    for (const b of this.boxes) if (b?.visible) b.material.uniforms.pulse.value = b.pulse * (.65 + .35 * Math.sin(t * 4));
    const P = this.pos, C = this.col, S = this.siz, sum = ln[0][0] + ln[1][1] + ln[2][2];
    for (let i = 0; i < this.N; i++) {
      const s = this.sp[i]; let a = 0;
      if (s.dust) { s.x += (s.vx + Math.sin(t * .4 + s.p) * 4) * dt; s.y += s.vy * dt; if (s.y < -10) { s.y = this.h + 10; s.x = Math.random() * this.w; } a = (.10 + .1 * Math.sin(t + s.p)) * (1 + Math.min(2, sum)); C[i * 4] = .9; C[i * 4 + 1] = .85; C[i * 4 + 2] = .75; }
      else if (s.life > 0) {
        s.age += dt; const q = s.age / s.life; if (q >= 1) { s.life = 0; } else {
          if (s.to) { const e = q * q; s.vx *= 1 - dt * 3; s.vy *= 1 - dt * 3; s.x += s.vx * dt; s.y += s.vy * dt; s.x += (s.to.x - s.x) * e * .22; s.y += (s.to.y - s.y) * e * .22; } else { s.vy += 90 * dt; s.vx *= 1 - dt * 1.6; s.vy *= 1 - dt * 1.6; s.x += s.vx * dt; s.y += s.vy * dt; }
          a = Math.sin(Math.min(1, q * 1.2 + .2) * Math.PI) * 1.1; C[i * 4] = s.c[0]; C[i * 4 + 1] = s.c[1]; C[i * 4 + 2] = s.c[2];
        }
      }
      P[i * 3] = s.x - this.w / 2 || 0; P[i * 3 + 1] = this.h / 2 - s.y || 0; P[i * 3 + 2] = 0; C[i * 4 + 3] = Math.max(0, a); S[i] = a > 0 ? s.s : 0;
    }
    const at = this.dots.geometry.attributes; at.position.needsUpdate = at.color4.needsUpdate = at.siz.needsUpdate = true;
    this.shake *= Math.exp(-dt * 6); this.cam.position.set(Math.sin(t * 61) * this.shake, Math.cos(t * 53) * this.shake, this.camZ);
    this.r.setRenderTarget(this.rt); this.r.render(this.room, this.cam); this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
  // Upload art and card faces a little at a time, so nothing stalls when a window first wakes.
  warm() {
    const q = [...Object.values(this.winTex).map(t => () => this.r.initTexture(t)), () => this.r.compile(this.scene, this.cam), ...CARDS.map(c => () => this.r.initTexture(this.face(c.id)))];
    for (const p of [this.pane(0)]) p.op = 0; const go = () => { const s = performance.now(); while (q.length && performance.now() - s < 5) q.shift()(); if (q.length) setTimeout(go, 24); }; go();
  }
  colorOf(id) { const c = CARDS[id]; return c.kind === 'num' ? rgb(HEX[c.c[0]]).map(v => Math.min(1, v * 1.2 + .1)) : [1, .9, .65]; }
}
