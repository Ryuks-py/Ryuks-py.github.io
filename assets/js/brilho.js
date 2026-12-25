/* O brilho do site inteiro: o que passa de um certo claro vaza para os lados, como em lente de verdade.
   A cena desce uma pirâmide de telas cada vez menores, volta somando e passa por uma curva de filme.
   A areia e o jogo usam este mesmo arquivo, por isso a luz é a mesma do começo ao fim da página. */

const TELA_V = `#version 300 es
layout(location=0) in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const DESCE = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uCorte;
void main(){
  vec4 a=texture(uTex,uv+uPx*vec2(-1.,-1.)),b=texture(uTex,uv+uPx*vec2(1.,-1.)),c=texture(uTex,uv+uPx*vec2(-1.,1.)),d=texture(uTex,uv+uPx*vec2(1.,1.)),e=texture(uTex,uv);
  vec4 s=(a+b+c+d)*.125+e*.5;
  float l=max(s.r,max(s.g,s.b));o=vec4(s.rgb*(uCorte>0.?smoothstep(uCorte,uCorte*2.2,l):1.),s.a);
}`;
const SOBE = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uF;
void main(){
  vec3 s=texture(uTex,uv).rgb*4.;
  s+=(texture(uTex,uv+uPx*vec2(-1.,0.)).rgb+texture(uTex,uv+uPx*vec2(1.,0.)).rgb+texture(uTex,uv+uPx*vec2(0.,-1.)).rgb+texture(uTex,uv+uPx*vec2(0.,1.)).rgb)*2.;
  s+=texture(uTex,uv+uPx*vec2(-1.,-1.)).rgb+texture(uTex,uv+uPx*vec2(1.,-1.)).rgb+texture(uTex,uv+uPx*vec2(-1.,1.)).rgb+texture(uTex,uv+uPx*vec2(1.,1.)).rgb;
  o=vec4(s/16.*uF,0.);
}`;
const JUNTA = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uTex,uBrilho;uniform float uF;
void main(){
  vec4 c=texture(uTex,uv);vec3 b=texture(uBrilho,uv).rgb*uF;
  vec3 x=c.rgb+b;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);           // curva de filme
  x=pow(clamp(x,0.,1.),vec3(1./2.2));
  float luz=max(x.r,max(x.g,x.b));o=vec4(x,clamp(max(c.a,luz*.9),0.,1.)); // alfa pré-multiplicado: o brilho soma no fundo da página
}`;

/* compila e já devolve o endereço de cada uniforme */
export const oficina = gl => {
  const compila = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
  return (v, f, saida) => { const p = gl.createProgram(); gl.attachShader(p, compila(gl.VERTEX_SHADER, v)); gl.attachShader(p, compila(gl.FRAGMENT_SHADER, f)); if (saida) gl.transformFeedbackVaryings(p, saida, gl.SEPARATE_ATTRIBS); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
};
/* desenho pesado: manda compilar em segundo plano e só devolve quando a placa termina, sem travar a rolagem */
export const oficinaCalma = gl => { const lado = gl.getExtension('KHR_parallel_shader_compile'), monta = oficina(gl); return async (v, f) => {
  if (lado) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }); gl.linkProgram(p);
    while (!gl.isContextLost() && !gl.getProgramParameter(p, lado.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 24));
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) { const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; } }
  return monta(v, f); }; };
/* sem placa de vídeo (desenho por processador), quem chama usa a versão simples */
export const semPlaca = gl => { const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; return { nome: n, sim: /swiftshader|llvmpipe|software|basic render/i.test(n) }; };

export function criarBrilho(gl, programa = oficina(gl)) {
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const pDesce = programa(TELA_V, DESCE), pSobe = programa(TELA_V, SOBE), pJunta = programa(TELA_V, JUNTA);
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  let W = 0, H = 0, cena, prof, niveis = [];
  const tela = (w, h, z) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, w, h); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (z) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); return { t, f, w, h }; };
  const passa = (prog, alvo, fonte, ajusta) => { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, alvo ? alvo.f : null); gl.viewport(0, 0, alvo ? alvo.w : W, alvo ? alvo.h : H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fonte.t); gl.uniform1i(prog.u.uTex, 0); if (prog.u.uPx) gl.uniform2f(prog.u.uPx, 1 / fonte.w, 1 / fonte.h); if (ajusta) ajusta(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return {
    /* telas intermediárias: cena em HDR e a pirâmide */
    medir(w, h) {
      if (w === W && h === H) return; W = w; H = h; [cena, ...niveis].forEach(x => x && (gl.deleteTexture(x.t), gl.deleteFramebuffer(x.f))); if (prof) gl.deleteRenderbuffer(prof);
      prof = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      cena = tela(W, H, prof); niveis = []; for (let i = 1, x = W >> 1, y = H >> 1; i <= 5 && x > 8 && y > 8; i++, x >>= 1, y >>= 1) niveis.push(tela(x, y)); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /* daqui em diante, tudo que for desenhado entra na cena */
    abrir() { gl.bindFramebuffer(gl.FRAMEBUFFER, cena.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); },
    /* desce a pirâmide, sobe somando e pinta na página */
    fechar(forca, corte = .55) {
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quad); let f = cena; niveis.forEach((nv, i) => { passa(pDesce, nv, f, u => gl.uniform1f(u.uCorte, i ? 0 : corte)); f = nv; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = niveis.length - 1; i > 0; i--) passa(pSobe, niveis[i - 1], niveis[i], u => gl.uniform1f(u.uF, .9)); gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, niveis[0].t); passa(pJunta, null, cena, u => { gl.uniform1i(u.uBrilho, 1); gl.uniform1f(u.uF, forca * .5); }); gl.bindVertexArray(null);
    },
  };
}
