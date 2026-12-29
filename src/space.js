/* Draws the galaxy: background stars, gas, dust, project suns and file stars. */
(function (root) {
  'use strict';
  const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }`;
  const CAM = 'uniform mat4 uVP; uniform vec3 uEye; uniform float uT; uniform vec3 uCR; uniform vec3 uCU; uniform float uDim; uniform float uN;';

  const STAR_V = CAM + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform float uK; uniform float uR; out vec3 c;
    void main(){ gl_Position=uVP*vec4(aP.xyz,1.); float s=aP.w*uK/gl_Position.w; float px=clamp(s,1.15*uR,3.6*uR); float a=min(1.,s*s/(px*px)*1.6); float near=smoothstep(.4,2.5,gl_Position.w); float tw=.82+.18*sin(uT*(1.+aC.w*3.)+aC.w*90.); c=aC.rgb*a*tw*near*uDim; gl_PointSize=px*1.7; }`;
  const STAR_F = 'in vec3 c; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; o=vec4(c*(1.-r)*(1.-r)*1.8,0.); }';

  const GAS_V = CAM + `layout(location=0) in vec2 aQ; layout(location=2) in vec4 iP; layout(location=3) in vec4 iC; out vec2 uv; flat out vec4 c;
    void main(){ float a=iC.w*6.283; float cs=cos(a), sn=sin(a); vec2 q=vec2(aQ.x*cs-aQ.y*sn,aQ.x*sn+aQ.y*cs); vec3 flatp=vec3(q,0.), face=uCR*q.x+uCU*q.y; vec3 p=iP.xyz+mix(flatp,face,.35)*iP.w;
      uv=(aQ*.5+.5)*.5+vec2(step(.5,fract(iC.w*7.)),step(.5,fract(iC.w*13.)))*.5; gl_Position=uVP*vec4(p,1.); float d=length(iP.xyz-uEye); c=vec4(iC.rgb*uDim*smoothstep(iP.w*.35,iP.w*2.,d),iC.w); }`;
  const GAS_F = 'in vec2 uv; flat in vec4 c; uniform sampler2D uTex; uniform float uDark; out vec4 o; void main(){ float a=texture(uTex,uv).r; if(uDark>.5) o=vec4(0.,0.,0.,a*c.r); else o=vec4(c.rgb*a,0.); }';

  const FILE_V = CAM + `layout(location=0) in vec2 aQ; layout(location=2) in vec4 iC; layout(location=3) in vec4 iU; layout(location=4) in vec4 iV; layout(location=5) in vec4 iM; uniform vec3 uCol[48]; uniform float uSel; uniform float uLang; uniform float uPx; uniform float uGrow;
    out vec2 q; flat out vec3 c; flat out float spike;
    void main(){ float g=smoothstep(iM.y*.6/uN,iM.y*.6/uN+.35,uGrow); float a=iU.w+uT*.10/pow(max(iC.w,.3),1.2); vec3 p=iC.xyz+(iU.xyz*cos(a)+iV.xyz*sin(a))*iC.w*g; vec4 k=uVP*vec4(p,1.);
      float r=iV.w, m=k.w*uPx*1.45, rr=max(r,m); float amp=(r/rr); float on=(uLang<-.5||abs(uLang-iM.x)<.5)?1.:.05; on*=(uSel<-.5||abs(uSel-iM.y)<.5)?1.:.30; float tw=.86+.14*sin(uT*2.+iM.z*70.);
      c=uCol[int(iM.x)]*on*tw*g*(.62+.38*amp); spike=smoothstep(.055,.16,r); q=aQ*6.; p+=(uCR*aQ.x+uCU*aQ.y)*rr*6.; gl_Position=uVP*vec4(p,1.); }`;
  const FILE_F = `in vec2 q; flat in vec3 c; flat in float spike; out vec4 o; void main(){ float r=length(q); float e=smoothstep(6.,3.,r); float core=exp(-r*r*1.5), halo=.13*exp(-r*.95); vec2 a=abs(q); float s=(exp(-a.y*9.)*exp(-a.x*.85)+exp(-a.x*9.)*exp(-a.y*.85))*.55*spike;
      vec3 col=mix(c,vec3(max(c.r,max(c.g,c.b))),.22+.35*exp(-r*r*7.))*core*2.0+c*(halo+s)*2.0; o=vec4(col*e,0.); }`;

  const SUN_V = CAM + `layout(location=0) in vec2 aQ; layout(location=2) in vec4 iP; layout(location=3) in vec4 iC; layout(location=4) in vec4 iD; uniform float uSel; uniform float uLang; uniform float uPx; uniform float uGrow; out vec2 q; flat out vec4 c; flat out vec4 d; flat out float on;
    void main(){ q=aQ*5.; c=iC; d=iD; float g=smoothstep(iC.w*.6/uN,iC.w*.6/uN+.25,uGrow); on=((uLang<-.5||abs(uLang-iD.w)<.5)?1.:.10)*((uSel<-.5||abs(uSel-iC.w)<.5)?1.:.42)*g; vec4 k=uVP*vec4(iP.xyz,1.); float r=max(iP.w,k.w*uPx*1.6); vec3 p=iP.xyz+(uCR*q.x+uCU*q.y)*r; gl_Position=uVP*vec4(p,1.); }`;
  const SUN_F = CAM + NOISE + `in vec2 q; flat in vec4 c; flat in vec4 d; flat in float on; out vec4 o;
    void main(){ float r=length(q); vec3 col=vec3(0.); float al=0.; float seed=c.w*3.7;
      if(r<1.){ float z=sqrt(1.-r*r); vec3 n=vec3(q,z); float an=uT*.05+seed; vec2 s=vec2(atan(n.x,n.z)+an,n.y*1.6); float g=fbm(s*3.2+fbm(s*2.+uT*.06)*1.6), f=fbm(s*9.-uT*.08); float limb=pow(z,.45);
        col=mix(c.rgb,d.rgb,smoothstep(.45,.75,g)*.8)*(.55+1.5*g*g)*limb*1.9+c.rgb*pow(1.-z,2.5)*2.2+vec3(1.)*pow(f,5.)*2.*limb; al=smoothstep(1.,.97,r); col*=al; }
      float a=atan(q.y,q.x); float fl=fbm(vec2(a*2.2+seed,r*.8-uT*.12))*fbm(vec2(a*5.-seed,uT*.05)); float cor=exp(-(r-1.)*1.5)*smoothstep(.9,1.05,r)*(.35+1.7*fl)+.045*exp(-r*.75); col+=c.rgb*cor*smoothstep(5.,3.4,r)*.92; o=vec4(col*on,al*min(1.,on*4.)); }`;

  const LINE_V = CAM + 'layout(location=0) in vec2 aQ; layout(location=2) in vec4 iC; layout(location=3) in vec4 iU; layout(location=4) in vec4 iV; layout(location=5) in vec4 iM; out vec4 c; void main(){ vec3 p=iC.xyz+(iU.xyz*aQ.x+iV.xyz*aQ.y)*iC.w; c=vec4(iM.rgb*iM.a,0.); gl_Position=uVP*vec4(p,1.); }';
  const LINE_F = 'in vec4 c; out vec4 o; void main(){ o=c; }';
  const PATH_V = CAM + 'layout(location=0) in vec4 aP; uniform float uK; uniform float uR; uniform float uAt; out float a; void main(){ gl_Position=uVP*vec4(aP.xyz,1.); float p=aP.w; float run=exp(-pow((fract(uT*.045)-p)*30.,2.)); a=(.20+.75*smoothstep(.0,.004,uAt-p)*step(0.,uAt)+run*1.2)*uDim; gl_PointSize=clamp(.05*uK/gl_Position.w,1.3*uR,3.4*uR); }';
  const PATH_F = 'in float a; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; o=vec4(vec3(1.,.76,.48)*a*max(0.,1.-dot(q,q)),0.); }';

  const FINAL = `in vec2 uv; out vec4 o; uniform sampler2D uScene; uniform sampler2D uBloom; uniform sampler2D uSoft; uniform vec2 uRes; uniform float uT; uniform float uFade;
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 c=uv-.5; float r2=dot(c,c); vec2 ca=c*r2*.005; vec3 s=vec3(texture(uScene,uv-ca).r,texture(uScene,uv).g,texture(uScene,uv+ca).b); vec3 b=texture(uBloom,uv).rgb; vec3 x=(s+b*.12)*(1.-r2*.9)+vec3(.0016,.0019,.0042);
      x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); x=pow(x,vec3(1./2.2)); x+=(n(uv*uRes+fract(uT)*37.)-.5)*.02; o=vec4(x*uFade,1.); }`;

  function rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const armAngle = (r) => 3.05 * Math.log(r + 3.5);                                  // the shape of the spiral

  root.Space = class {
    constructor(canvas) {
      const gl = this.gl = GLX.context(canvas); this.canvas = canvas; if (!gl) throw new Error('nowebgl');
      const P = (v, f, n) => GLX.program(gl, v, f, n);
      this.pStar = P(STAR_V, STAR_F, 'star'); this.pGas = P(GAS_V, GAS_F, 'gas'); this.pFile = P(FILE_V, FILE_F, 'file'); this.pSun = P(SUN_V, SUN_F, 'sun'); this.pLine = P(LINE_V, LINE_F, 'line'); this.pPath = P(PATH_V, PATH_F, 'path');
      this.post = new GLX.Post(gl, FINAL); this.post.flat = true;
      this.pCopy = P('layout(location=0) in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }', 'in vec2 uv; out vec4 o; uniform sampler2D t; void main(){ o=texture(t,uv); }', 'copy'); this.scale = 1; this.slow = this.quick = 0; this.background(); this.clouds();
      const ring = new Float32Array(194); for (let i = 0; i <= 96; i++) { ring[i * 2] = Math.cos(i / 96 * Math.PI * 2); ring[i * 2 + 1] = Math.sin(i / 96 * Math.PI * 2); }
      this.mLine = GLX.mesh(gl, ring, [[0, 2]], null, [[2, 4], [3, 4], [4, 4], [5, 4]]);
    }
    background() {
      const N = 170000, d = new Float32Array(N * 8), r = rng(7), gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
      for (let i = 0; i < N; i++) {
        let x, y, z, c, s = 0.035 + 0.06 * Math.pow(r(), 6); const k = r();
        if (k < 0.17) { const q = Math.abs(gs()) * 4.2, a = r() * 6.283, e = gs() * 0.5; x = Math.cos(a) * q; y = Math.sin(a) * q * 0.8; z = e * 2.6 * Math.exp(-q * 0.13); const w = 0.5 + 0.5 * r(); c = [1.0 * w, 0.72 * w, 0.42 * w]; }
        else if (k < 0.95) {
          const q = 5 + 68 * Math.pow(r(), 0.82), arm = r(), off = arm < 0.42 ? 0 : arm < 0.78 ? Math.PI : arm < 0.9 ? Math.PI * 0.5 : Math.PI * 1.5, wide = r() < 0.36 ? 1.0 : 0.20;
          const a = armAngle(q) + off + gs() * wide * (0.75 + 5 / q), j = gs() * 1.1; x = Math.cos(a) * (q + j); y = Math.sin(a) * (q + j); z = gs() * (0.55 + 1.0 * Math.exp(-q * 0.08)); const h = r(), w = (0.28 + 0.62 * r()) * Math.exp(-q * 0.011);
          c = h < 0.55 ? [0.62 * w, 0.76 * w, 1.0 * w] : h < 0.86 ? [1.0 * w, 0.92 * w, 0.80 * w] : h < 0.95 ? [1.0 * w, 0.62 * w, 0.36 * w] : [1.0 * w, 0.40 * w, 0.62 * w];
        } else { const u = r() * 2 - 1, a = r() * 6.283, q = 150 + 160 * r(), v = Math.sqrt(1 - u * u); x = q * v * Math.cos(a); y = q * v * Math.sin(a); z = q * u; const w = 0.3 + 0.7 * r(); c = [w, w, w]; s = 0.3 + 0.5 * Math.pow(r(), 4); }
        d.set([x, y, z, s, c[0], c[1], c[2], r()], i * 8);
      }
      this.mStar = GLX.mesh(this.gl, d, [[0, 4], [1, 4]]);
    }
    clouds() {
      const gl = this.gl, S = 512, H = 256, px = new Uint8Array(S * S), r = rng(3), g = new Float32Array(65 * 65); 
      for (let v = 0; v < 4; v++) {
        for (let i = 0; i < g.length; i++) g[i] = r();
        const n2 = (x, y) => { x &= 63.999; const fx = x % 64, fy = y % 64, a = fx | 0, b = fy | 0; let u = fx - a, w = fy - b; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const A = (p, q) => g[(q % 64) * 65 + (p % 64)]; return (A(a, b) * (1 - u) + A(a + 1, b) * u) * (1 - w) + (A(a, b + 1) * (1 - u) + A(a + 1, b + 1) * u) * w; };
        const fbm = (x, y) => { let s = 0, a = 0.5; for (let i = 0; i < 6; i++) { s += a * n2(x % 64, y % 64); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; };
        for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const u = x / H * 2 - 1, w = y / H * 2 - 1, q = Math.hypot(u, w), f = fbm(x / H * 4, y / H * 4 + fbm(x / H * 3 + 9, y / H * 3) * 2), m = Math.max(0, 1 - q), a = Math.max(0, f * 1.7 - 0.42) * m * m * (3 - 2 * m); px[((v >> 1) * H + y) * S + (v & 1) * H + x] = Math.min(255, a * 300); }
      }
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, S, S, 0, gl.RED, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const N = 760, D = 330, a = new Float32Array(N * 8), b = new Float32Array(D * 8), gs = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
      for (let i = 0; i < N; i++) { const core = i < 90, q = core ? Math.abs(gs()) * 5 : 6 + 62 * Math.pow(r(), 0.8), off = r() < 0.5 ? 0 : Math.PI, t = core ? r() * 6.28 : armAngle(q) + off + gs() * 0.17, k = r(), w = core ? 0.055 : 0.062 * Math.exp(-q * 0.012); const c = core ? [1, 0.62, 0.32] : k < 0.5 ? [0.20, 0.36, 1.0] : k < 0.74 ? [0.52, 0.26, 1.0] : k < 0.9 ? [1.0, 0.24, 0.50] : [0.16, 0.72, 0.82]; a.set([Math.cos(t) * q, Math.sin(t) * q, gs() * (core ? 1.4 : 0.6), core ? 9 : 5 + 9 * r(), c[0] * w, c[1] * w, c[2] * w, r()], i * 8); }
      for (let i = 0; i < D; i++) { const q = 7 + 52 * Math.pow(r(), 0.8), off = r() < 0.5 ? 0 : Math.PI, t = armAngle(q) + off - 0.30 + gs() * 0.07; b.set([Math.cos(t) * q, Math.sin(t) * q, 0.25 + gs() * 0.25, 2.6 + 4.2 * r(), 0.55, 0, 0, r()], i * 8); }
      this.mGas = GLX.mesh(gl, GLX.quad, [[0, 2]], null, [[2, 4], [3, 4]]); this.mGas.set(a); this.nGas = N; this.mDust = GLX.mesh(gl, GLX.quad, [[0, 2]], null, [[2, 4], [3, 4]]); this.mDust.set(b); this.nDust = D;
    }
    // files: [{c, rho, u, phase, v, size, lang, proj}], suns: [{p, r, c1, c2, i, lang}]
    set(files, suns, path, colors) {
      const gl = this.gl, f = new Float32Array(files.length * 16), s = new Float32Array(suns.length * 12);
      files.forEach((q, i) => f.set([...q.c, q.rho, ...q.u, q.phase, ...q.v, q.size, q.lang, q.proj, q.seed, 0], i * 16)); suns.forEach((q, i) => s.set([...q.p, q.r, ...q.c1, q.i, ...q.c2, q.lang], i * 12));
      this.mFile = GLX.mesh(gl, GLX.quad, [[0, 2]], null, [[2, 4], [3, 4], [4, 4], [5, 4]]); this.mFile.set(f); this.nFile = files.length;
      this.mSun = GLX.mesh(gl, GLX.quad, [[0, 2]], null, [[2, 4], [3, 4], [4, 4]]); this.mSun.set(s); this.nSun = suns.length; this.mPath = GLX.mesh(gl, path, [[0, 4]]); this.colors = new Float32Array(144); colors.forEach((c, i) => this.colors.set(c, i * 3));
    }
    lines(list) { const d = new Float32Array(list.length * 16); list.forEach((q, i) => d.set([...q.c, q.r, ...q.u, 0, ...q.v, 0, ...q.col, q.a], i * 16)); this.mLine.set(d); this.nLine = list.length; }
    size(w, h) { const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } this.post.resize(Math.max(320, Math.round(W * this.scale)), Math.max(200, Math.round(H * this.scale))); this.W = W; this.H = H; }
    picture(w, h, cam, t, o) { const m = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE), k = Math.min(1, m / w, m / h); w = Math.round(w * k); h = Math.round(h * k); this.canvas.width = this.W = w; this.canvas.height = this.H = h; this.post.resize(w, h); this.draw(cam, t, o); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.canvas, 0, 0); return c; }
    adapt(ms) { if (ms > 24) { this.slow++; this.quick = 0; } else if (ms < 17.5) { this.quick++; this.slow = Math.max(0, this.slow - 1); } if (this.slow > 40 && this.scale > 0.5) { this.scale = Math.max(0.5, this.scale - 0.12); this.slow = 0; } if (this.quick > 900 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.12); this.quick = 0; } }
    draw(cam, t, o) {
      const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); const px = cam.tan * 2 / this.post.h, K = this.post.h / (cam.tan * 2);
      const use = (p) => { const u = p.use(); gl.uniformMatrix4fv(u.uVP, false, cam.vp); if (u.uEye) gl.uniform3fv(u.uEye, cam.eye); if (u.uT) gl.uniform1f(u.uT, t % 5000); if (u.uCR) { gl.uniform3fv(u.uCR, cam.r); gl.uniform3fv(u.uCU, cam.u); } if (u.uDim) gl.uniform1f(u.uDim, o.dim); if (u.uPx) gl.uniform1f(u.uPx, px); if (u.uK) { gl.uniform1f(u.uK, K); gl.uniform1f(u.uR, Math.max(1, this.post.h / 1100)); } if (u.uSel) gl.uniform1f(u.uSel, o.sel); if (u.uLang) gl.uniform1f(u.uLang, o.lang); if (u.uGrow) { gl.uniform1f(u.uGrow, o.grow); gl.uniform1f(u.uN, Math.max(40, this.nSun)); } return u; };
      // Gas and dust are soft, so a quarter of the resolution is enough. rgb = light, alpha = what shines through.
      const lw = this.post.w >> 2, lh = this.post.h >> 2; if (!this.low || this.low.w !== lw || this.low.h !== lh) { if (this.low) { gl.deleteTexture(this.low.t); gl.deleteFramebuffer(this.low.f); } this.low = this.post.tex(lw, lh); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.low.f); gl.viewport(0, 0, lw, lh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      let u = use(this.pGas); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uDark, 0); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); this.mGas.draw(this.nGas);
      gl.uniform1f(u.uDark, 1); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); this.mDust.draw(this.nDust);
      this.post.begin([0, 0, 0]); gl.blendFunc(gl.ONE, gl.ONE); use(this.pStar); this.mStar.draw(0, gl.POINTS);
      u = this.pCopy.use(); gl.bindTexture(gl.TEXTURE_2D, this.low.t); gl.uniform1i(u.t, 0); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); this.post.quad.draw(); gl.blendFunc(gl.ONE, gl.ONE);
      u = use(this.pPath); gl.uniform1f(u.uAt, o.path); this.mPath.draw(0, gl.POINTS); if (this.nLine) { use(this.pLine); this.mLine.draw(this.nLine, gl.LINE_STRIP); }
      u = use(this.pFile); gl.uniform3fv(u.uCol, this.colors); this.mFile.draw(this.nFile);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(this.pSun); this.mSun.draw(this.nSun);
      this.post.end(this.W, this.H, (v) => { gl.uniform1f(v.uT, t % 100); gl.uniform1f(v.uFade, o.fade); }, 0.84);
    }
  };
  root.Space.rng = rng; root.Space.armAngle = armAngle;
})(window);
