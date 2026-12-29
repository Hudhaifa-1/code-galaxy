/* A very small WebGL2 toolkit: programs, buffers, camera maths, HDR + bloom. */
(function (root) {
  'use strict';
  const GLX = {};

  GLX.context = function (canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return null;
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    return gl;
  };

  GLX.program = function (gl, vs, fs, name) {
    const head = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n';
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, head + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error((name || '') + ' shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((name || '') + ' link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u, use() { gl.useProgram(p); return u; } };
  };

  /* A mesh, optionally drawn many times. layout: [[location, size], ...] */
  GLX.mesh = function (gl, verts, layout, index, instLayout) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const attach = (lay, div) => {
      const stride = lay.reduce((s, l) => s + l[1], 0) * 4; let o = 0;
      for (const [loc, size] of lay) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, o); gl.vertexAttribDivisor(loc, div); o += size * 4; }
      return stride;
    };
    const vs = attach(layout, 0);
    let ib = null, count = verts.byteLength / vs;
    if (index) { ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); count = index.length; }
    let inst = null, cap = 0;
    if (instLayout) { inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); attach(instLayout, 1); }
    gl.bindVertexArray(null);
    const type = index && index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    return {
      set(data, floats) {
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        const bytes = (floats === undefined ? data.length : floats) * 4;
        if (bytes > cap) { cap = Math.max(bytes, 1024) * 1.5 | 0; cap -= cap % 4; gl.bufferData(gl.ARRAY_BUFFER, cap, gl.DYNAMIC_DRAW); }
        if (bytes) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, bytes / 4);
      },
      draw(n, mode) {
        const m = mode === undefined ? gl.TRIANGLES : mode;
        gl.bindVertexArray(vao);
        if (instLayout) { if (n > 0) index ? gl.drawElementsInstanced(m, count, type, 0, n) : gl.drawArraysInstanced(m, 0, count, n); }
        else index ? gl.drawElements(m, count, type, 0) : gl.drawArrays(m, 0, count);
        gl.bindVertexArray(null);
      },
    };
  };

  GLX.grid = function (nu, nv) {                      // (nu+1)x(nv+1) points over 0..1
    const v = new Float32Array((nu + 1) * (nv + 1) * 2), ix = []; let o = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { v[o++] = i / nu; v[o++] = j / nv; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    return { v, i: v.length / 2 > 65000 ? new Uint32Array(ix) : new Uint16Array(ix) };
  };
  GLX.quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);

  // ----------------------------------------------------------------- maths --
  const V = GLX.V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  GLX.mul4 = function (a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  GLX.camera = function (eye, target, up, fov, aspect, near, far, shift) {
    const f = V.norm(V.sub(target, eye)), r = V.norm(V.cross(f, up)), u = V.cross(r, f);
    const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -V.dot(r, eye), -V.dot(u, eye), V.dot(f, eye), 1]);
    const t = 1 / Math.tan(fov / 2), sx = shift ? shift[0] : 0, sy = shift ? shift[1] : 0;
    const proj = new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    const vp = GLX.mul4(proj, view);
    return {
      eye, r, u, f, vp, view, proj, tan: 1 / t, aspect, shift: [sx, sy],
      project(p) {                                     // -> [ndcX, ndcY, w]
        const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
        return [(vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w, (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w, w];
      },
      ray(nx, ny) { const a = (nx - sx) * aspect / t, b = (ny - sy) / t; return V.norm([f[0] + r[0] * a + u[0] * b, f[1] + r[1] * a + u[1] * b, f[2] + r[2] * a + u[2] * b]); },
    };
  };

  // ---------------------------------------------------------------- colour --
  // OKLCH gives hues that all look equally bright. Returns linear RGB.
  GLX.oklch = function (L, C, h) {
    const a = C * Math.cos(h * Math.PI * 2), b = C * Math.sin(h * Math.PI * 2);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((x) => Math.max(0, x));
  };
  GLX.css = (c, a) => { const g = c.map((x) => Math.round(255 * Math.min(1, x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055))); return a === undefined ? `rgb(${g})` : `rgba(${g},${a})`; };

  // ----------------------------------------------------------- HDR + bloom --
  const FS_V = 'layout(location=0) in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }';
  GLX.Post = class {
    constructor(gl, finalFS) {
      this.gl = gl; this.w = 0; this.h = 0; this.levels = [];
      this.quad = GLX.mesh(gl, GLX.quad, [[0, 2]]);
      this.down = GLX.program(gl, FS_V, `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
        vec3 s(vec2 d){ vec3 c=texture(t,uv+d*px).rgb; if(first>.5){ float m=max(c.r,max(c.g,c.b)); c*=1./(1.+m*.12); c=min(c,vec3(24.)); } return c; }
        void main(){ vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));
          vec3 b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)); vec3 c=s(vec2(0,-2))+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2));
          o=vec4(a*.125+b*.03125+c*.0625+s(vec2(0))*.125,1.); }`, 'down');
      this.up = GLX.program(gl, FS_V, `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float k;
        void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y))); c+=w*texture(t,uv+vec2(x,y)*px*1.2).rgb; } o=vec4(c/16.*k,1.); }`, 'up');
      this.final = GLX.program(gl, FS_V, finalFS, 'final');
    }
    tex(w, h) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    }
    resize(w, h) {
      const gl = this.gl; if (w === this.w && h === this.h) return;
      this.w = w; this.h = h;
      for (const l of this.levels) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); }
      if (this.ms) { gl.deleteFramebuffer(this.ms); gl.deleteRenderbuffer(this.rc); gl.deleteRenderbuffer(this.rd); gl.deleteTexture(this.scene.t); gl.deleteFramebuffer(this.scene.f); }
      const samples = this.flat ? 0 : Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0);
      this.scene = this.tex(w, h);
      this.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms);
      this.rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc);
      this.rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rd);
      this.levels = []; let a = w, b = h;
      for (let i = 0; i < 7; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.levels.push(this.tex(a, b)); }
    }
    begin(clear) {
      const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h);
      gl.clearColor(clear[0], clear[1], clear[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
    end(outW, outH, setUniforms, spread) {
      const gl = this.gl, w = this.w, h = this.h;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0);
      let u = this.down.use(), src = this.scene; gl.uniform1i(u.t, 0);
      this.levels.forEach((l, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.w, l.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(u.px, 1 / src.w, 1 / src.h); gl.uniform1f(u.first, i === 0 ? 1 : 0); this.quad.draw(); src = l; });
      u = this.up.use(); gl.uniform1i(u.t, 0); gl.uniform1f(u.k, spread || 0.85); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = this.levels.length - 1; i > 0; i--) { const s = this.levels[i], d = this.levels[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(u.px, 1 / s.w, 1 / s.h); this.quad.draw(); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, outW, outH);
      u = this.final.use();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene.t); gl.uniform1i(u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.levels[0].t); gl.uniform1i(u.uBloom, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.levels[1].t); gl.uniform1i(u.uSoft, 2);
      if (u.uRes) gl.uniform2f(u.uRes, outW, outH);
      setUniforms(u); this.quad.draw(); gl.activeTexture(gl.TEXTURE0);
    }
  };

  root.GLX = GLX;
})(window);
