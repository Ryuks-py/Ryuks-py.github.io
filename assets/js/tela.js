/* A tela do jogo: o quadro que o SELECT devolveu, refeito em grãos de areia e com o mesmo brilho do topo.
   Este arquivo não sabe nada do jogo. Recebe pixels e cuida só de como a areia pousa, voa e cai. */
import { oficina, criarBrilho, semPlaca } from './brilho.js';

const GRAO = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uQuadro;uniform ivec2 uTam;uniform int uSub;uniform vec2 uEsc;uniform float uGrao,uT,uMonta,uVoo,uModo,uGanho;
out vec3 vCor;
float h(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
void main(){
  ivec2 lado=uTam*uSub,g=ivec2(gl_VertexID%lado.x,gl_VertexID/lado.x);
  vec4 px=texelFetch(uQuadro,g/uSub,0);
  float id=float(gl_VertexID%8191)+float(gl_VertexID/8191)*.618,a=h(id),b=h(id*1.7+3.),c=h(id*2.3+7.);
  vec2 p=(vec2(g)+.5+(vec2(a,b)-.5)*.62)/vec2(lado)*2.-1.;p.y=-p.y;
  vec3 cor=pow(px.rgb,vec3(2.2))*uGanho;
  float tam=mix(.86,1.3,c),luz=mix(.68,1.32,b);
  luz*=1.+step(.985,a)*pow(max(0.,sin(uT*mix(.8,2.4,b)+c*40.)),10.)*2.2;       // alguns grãos faíscam
  if(uModo<.5){
    // pousando: cada grão sai da nuvem na sua vez, do centro para as bordas
    float r=a*.78+min(1.,length(p)*.7)*.22,k=smoothstep(r-.14,r+.14,uMonta*1.28-.14);k=k*k*(3.-2.*k);
    if(k<1.){float an=c*6.2832+uT*mix(.04,.2,b),ra=mix(.35,1.7,h(id*3.1+1.));p=mix(vec2(cos(an)*ra*1.15,sin(an)*ra+sin(uT*.5+c*20.)*.06),p,k);luz*=mix(.6,1.,k);}
  }else{
    if(px.a<.5){gl_Position=vec4(9.,9.,9.,1.);vCor=vec3(0.);return;}
    if(uModo<1.5){
      // parede que deixou de existir: estoura na direção de quem olha
      float t=max(0.,uVoo-a*.16);
      p+=normalize(p+(vec2(a,c)-.5)*.7)*mix(.5,2.6,b)*t*(.3+length(p))+vec2(sin(c*40.+t*6.),cos(a*40.+t*5.))*.16*t;
      p.y-=t*t*.9*mix(.3,1.3,c);tam*=1.+t*2.4*c;luz*=1.7*exp(-t*2.7);
    }else{
      // a tabela sumiu: o mundo inteiro cai
      float d=max(0.,uVoo-a*.3-abs(p.x)*.22);p.y-=d*d*2.8*mix(.6,1.5,b);p.x+=sin(c*30.)*d*.14;luz*=exp(-d*.5);
    }
  }
  gl_Position=vec4(p*uEsc,0.,1.);gl_PointSize=uGrao*tam;vCor=cor*luz;
}`;
const PONTO = `#version 300 es
precision mediump float;in vec3 vCor;out vec4 o;
void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q)*4.;if(d>1.)discard;o=vec4(vCor*(1.12-d*.5),1.);}`;

/* versão simples, para aparelho sem placa de vídeo: os mesmos pixels, sem areia */
function telaPlana(cv) {
  const cx = cv.getContext('2d'), t = { simples: true, visivel: true, monta() {}, estourar() {}, cair() { cx.clearRect(0, 0, cv.width, cv.height); }, voltar() {},
    capa(img) { cv.width = img.naturalWidth; cv.height = img.naturalHeight; cx.drawImage(img, 0, 0); cv.style.objectFit = 'cover'; },
    quadro(px, L, A) { if (cv.width !== L || cv.height !== A) { cv.width = L; cv.height = A; } cv.style.objectFit = 'fill'; cx.putImageData(new ImageData(new Uint8ClampedArray(px), L, A), 0, 0); } };
  cv.style.imageRendering = 'pixelated'; return t;
}

export function criarTela(cv, { parado = false, forcar = false } = {}) {
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const outra = () => { const n = cv.cloneNode(); cv.replaceWith(n); return telaPlana(n); };
  if (!gl) return telaPlana(cv);
  if (semPlaca(gl).sim && !forcar) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return outra(); }
  let prog, luzes; try { const programa = oficina(gl); prog = programa(GRAO, PONTO); luzes = criarBrilho(gl, programa); } catch (e) { console.warn('tela do jogo:', e); return outra(); }
  const nada = gl.createVertexArray();
  const folha = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)); return { t, L: 0, A: 0 }; };
  const imagem = folha(), fantasma = folha();
  const sobe = (f, px, L, A) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t); if (f.L !== L || f.A !== A) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, L, A, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); f.L = L; f.A = A; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  let W = 0, H = 0, sub = 2, ultimo = null, antes = null, monta = parado ? 1 : 0, meta = monta, ritmo = 1.1, voo = -1, modo = 1, escondida = false, T = 0, rel = 0, rodando = false, visivel = false, sujo = true, lento = 0;
  const medir = () => { const d = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d)); if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; luzes.medir(W, H); sujo = true; } };
  function camada(f, m) {
    // cobre a área toda sem distorcer, como object-fit: cover
    const ra = W / H, ri = f.L / f.A, ex = ri > ra ? ri / ra : 1, ey = ri > ra ? 1 : ra / ri, u = prog.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, f.t); gl.uniform1i(u.uQuadro, 0); gl.uniform2i(u.uTam, f.L, f.A); gl.uniform2f(u.uEsc, ex, ey); gl.uniform1f(u.uGrao, W * ex / f.L / sub); gl.uniform1f(u.uModo, m);
    gl.drawArrays(gl.POINTS, 0, f.L * f.A * sub * sub);
  }
  function desenha() {
    luzes.abrir(); gl.useProgram(prog.p); gl.bindVertexArray(nada); const u = prog.u;
    gl.uniform1i(u.uSub, sub); gl.uniform1f(u.uT, T); gl.uniform1f(u.uMonta, monta); gl.uniform1f(u.uGanho, 1.5); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (imagem.L && !escondida) camada(imagem, 0);
    if (voo >= 0 && fantasma.L) { gl.uniform1f(u.uVoo, voo); if (modo === 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } camada(fantasma, modo); gl.disable(gl.BLEND); }
    luzes.fechar(.95, .42);
  }
  function laco(t) {
    if (!visivel || document.hidden || gl.isContextLost()) { rodando = false; return; }
    rodando = true; const bruto = rel ? t - rel : 16, dt = Math.min(.05, bruto / 1000); rel = t; T += dt; medir();
    if (monta !== meta) { monta += Math.sign(meta - monta) * Math.min(Math.abs(meta - monta), dt * ritmo); sujo = true; }
    if (voo >= 0) { voo += dt; sujo = true; if (voo > (modo === 1 ? 1.5 : 2.2)) voo = -1; }
    if (!parado || sujo) desenha(); sujo = false;
    // máquina apertada: um grão por pixel em vez de quatro
    if (sub === 2 && bruto < 200) { lento += bruto > 27 ? 1 : -.6; if (lento < 0) lento = 0; if (lento > 50) sub = 1; }
    requestAnimationFrame(laco);
  }
  const acorda = () => { sujo = true; if (visivel && !rodando && !document.hidden) { rel = 0; requestAnimationFrame(laco); } };
  addEventListener('resize', acorda); document.addEventListener('visibilitychange', acorda);
  return {
    simples: false, get sub() { return sub; }, get gl() { return gl; },
    get visivel() { return visivel; }, set visivel(v) { visivel = v; acorda(); },
    capa(img) { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); sobe(imagem, d.data, c.width, c.height); acorda(); },
    /* v: quanto da imagem já pousou, de 0 a 1 */
    monta(v, vel = 1.1) { meta = parado ? 1 : v; if (parado) monta = 1; ritmo = vel; acorda(); },
    quadro(px, L, A) {
      const novo = new Uint8Array(px); sobe(imagem, novo, L, A); escondida = false;
      if (antes) { // primeiro quadro depois da troca de crachá: o que mudou vira areia solta
        if (!parado && antes.L === L && antes.A === A) { const f = antes.px; for (let i = 0; i < f.length; i += 4) f[i + 3] = Math.abs(f[i] - novo[i]) + Math.abs(f[i + 1] - novo[i + 1]) + Math.abs(f[i + 2] - novo[i + 2]) > 60 && f[i] + f[i + 1] + f[i + 2] > 70 ? 255 : 0; sobe(fantasma, f, L, A); voo = 0; modo = 1; }
        antes = null;
      }
      ultimo = { px: novo, L, A }; if (parado) acorda();
    },
    estourar() { if (ultimo) antes = { px: ultimo.px.slice(), L: ultimo.L, A: ultimo.A }; },
    cair() { if (!ultimo || escondida) return; escondida = true; if (parado) { acorda(); return; } const f = ultimo.px.slice(); for (let i = 3; i < f.length; i += 4) f[i] = 255; sobe(fantasma, f, ultimo.L, ultimo.A); voo = 0; modo = 2; acorda(); },
    voltar() { escondida = false; voo = -1; antes = null; if (!parado) { monta = 0; meta = 1; ritmo = 1.6; } acorda(); },
  };
}
