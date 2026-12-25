/* Areia: centenas de milhares de grãos com física na GPU (WebGL2 + transform feedback).
   Cada grão tem uma casa. A mola puxa para casa, o ponteiro e o vento tiram de lá.
   A posição nunca volta para o JavaScript: a placa de vídeo lê um buffer e escreve no outro. */

import { oficina, criarBrilho, semPlaca } from './brilho.js';

const MOVE = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;   // posição + vida
layout(location=1) in vec4 aVel;   // velocidade + calor
layout(location=2) in vec4 aCasa;  // casa + semente
layout(location=3) in vec4 aNorm;  // normal + grupo (andar do prédio, projeto...)
uniform float uT,uDt,uSolta,uPoeira,uLarg,uAgita,uGrupo;uniform vec3 uPuxa,uMuda,uCaixa;
uniform vec4 uMouse,uBoom;uniform mat3 uRot;
out vec4 vPos,vVel;
float h(float n){return fract(sin(n*91.3458)*47453.5453);}
// fluxo ABC: turbulência barata e sem divergência (os grãos não se amontoam)
vec3 fluxo(vec3 p,float t){
  vec3 q=p*2.3+vec3(t*.11,t*.23,t*.17);
  vec3 a=vec3(sin(q.z)+cos(q.y),sin(q.x)+cos(q.z),sin(q.y)+cos(q.x));
  q=p.zxy*5.7+a*.7+t*.31;
  return a*.55+vec3(sin(q.z)+cos(q.y),sin(q.x)+cos(q.z),sin(q.y)+cos(q.x))*.45;
}
void main(){
  vec3 p=aPos.xyz+uMuda,v=aVel.xyz,casa=aCasa.xyz;if(abs(aNorm.w*127.-uGrupo)<.5)casa+=uPuxa;float vida=aPos.w,calor=aVel.w,s=aCasa.w,s2=h(s*3.7+.1),s3=h(s*9.1+.7);
  vec3 pr=uRot*p;vec2 d=pr.xy-uMouse.xy;float g=exp(-dot(d,d)*uMouse.z),livre=0.;
  float forca=uMouse.w*g;
  if(uPoeira>.5){
    // poeira: solta-se da letra, sobe no vento e renasce em casa
    vida-=uDt*mix(.16,.42,s2);
    if(vida<=0.){p=casa;v=vec3(0.);vida=1.;calor=0.;}
    vec3 f=fluxo(p*1.2,uT+s*2.);
    v+=(f*.55+vec3(.42,.2,.12)*(1.-vida)+vec3(.6,.35,1.6)*uSolta)*uDt*mix(.5,1.6,s3);
    v*=exp(-uDt*1.1);
  }else{
    // rolagem: o vento passa da esquerda para a direita e leva a letra embora
    float ordem=(casa.x/uLarg*.5+.5)*.72+s2*.28;
    livre=smoothstep(ordem-.06,ordem+.06,uSolta*1.12-.06);
    float k=mix(42.,105.,s2)*(1.-livre);
    v+=(casa-p)*k*uDt;
    v+=fluxo(p+(vec3(s,s2,s3)-.5)*.9*livre,uT+s2*livre*2.)*uDt*(uAgita+livre*2.8*mix(.5,1.6,s));
    v+=vec3(.9,.7,2.4)*livre*uDt*mix(.6,2.2,s3);
    v*=exp(-uDt*mix(mix(7.,11.,s3),1.4,livre));
  }
  vec2 dir=d/(length(d)+1e-4);
  vec3 emp=vec3(dir*forca*mix(.6,1.5,s3)+vec2(-d.y,d.x)*forca*2.2,forca*(s2-.35)*1.3)*uDt;
  vec2 e=pr.xy-uBoom.xy;float eb=exp(-dot(e,e)*uBoom.w)*uBoom.z;
  emp+=vec3(e/(length(e)+.02)*eb*mix(.5,1.4,s2),eb*(s3-.3)*1.4);
  v+=emp*uRot; // vetor à esquerda = matriz transposta: volta para o espaço da peça
  p+=v*uDt;
  if(livre>.5){vec3 cx=uCaixa,ct=vec3(0.,0.,.5);p=mod(p-ct+cx,2.*cx)-cx+ct;}
  calor=max(calor*exp(-uDt*2.2),clamp(length(v)*.62-.12,0.,1.)*(1.-livre*.93));
  vPos=vec4(p,vida);vVel=vec4(v,calor);
}`;
const VAZIO = `#version 300 es
precision mediump float;out vec4 o;void main(){o=vec4(0.);}`;

const GRAO_V = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos;layout(location=1) in vec4 aVel;layout(location=2) in vec4 aCasa;layout(location=3) in vec4 aNorm;
uniform mat3 uRot;uniform vec3 uLuz;uniform vec2 uDesl;uniform float uGrupo,uApaga,uEscuro,uVento,uT,uTeto,uChao,uSolta,uCam,uAsp,uPx,uPoeira,uLarg,uGanho,uCor;
out vec4 vCor;
float h(float n){return fract(sin(n*91.3458)*47453.5453);}
void main(){
  vec3 p=uRot*aPos.xyz;float s=aCasa.w,s2=h(s*5.3+.2),s3=h(s*8.9+.4),calor=aVel.w;
  float z=uCam-p.z;
  gl_Position=vec4((p.x+uDesl.x)*uCam/uAsp,(p.y+uDesl.y)*uCam,(z-.1)*1.02-.05,z);
  gl_PointSize=clamp(uPx*uCam/z*mix(.75,1.35,s2),1.,uTeto);
  if(uPoeira<.5&&uSolta>.5&&s3>uVento)gl_Position=vec4(9.,9.,9.,1.); // no vento, menos grãos e mais espaço
  float perto=smoothstep(.5,1.3,z)*smoothstep(uChao-.3,uChao+.1,p.y);if(z<.5)gl_Position=vec4(9.,9.,9.,1.); // colado na câmera não desenha
  // cada grão tem um lado um pouco diferente: é isso que faz a areia faiscar
  vec3 n=normalize(uRot*(aNorm.xyz+(vec3(h(s*2.1),h(s*3.3),h(s*4.7))-.5)*.75));
  // longe de casa o grão rodopia e pisca
  float solto=smoothstep(.05,.45,distance(aPos.xyz,aCasa.xyz));vec3 rod=vec3(sin(uT*mix(2.,9.,s2)+s*40.),cos(uT*mix(2.,8.,s3)+s2*40.),sin(uT*mix(1.,6.,s)+s3*40.));
  n=normalize(mix(n,rod,solto*.9));
  vec3 L=normalize(uLuz-p),V=normalize(vec3(0.,0.,uCam)-p),H=normalize(L+V);
  float dif=max(dot(n,L),0.),esp=pow(max(dot(n,H),0.),48.)*step(.55,s3)*2.6,borda=pow(1.-max(dot(n,V),0.),3.);
  vec3 gelo=vec3(.89,.89,.85),lima=vec3(.645,1.,.045),laranja=vec3(1.,.125,.03);
  float x=clamp(aCasa.x/uLarg*.5+.5,0.,1.),grupo=aNorm.w*127.,vivo=uGrupo<-.5?1.:step(abs(grupo-uGrupo),.5);
  vec3 base=mix(gelo,lima,step(s2,uGrupo<-.5?mix(x*.92,uCor,step(0.,uCor)):mix(uCor,.94,vivo)));
  base=mix(base,laranja,step(.955,s3))*(uGrupo<-.5?1.:mix(uApaga,1.25,vivo));
  if(uPoeira>.5){
    float vida=aPos.w,a=smoothstep(0.,.25,vida)*smoothstep(1.,.86,vida);
    vCor=vec4(mix(base,laranja,calor*.5)*a*perto*uGanho*(.5+s3),0.);
  }else{
    vec3 c=base*(.1+solto*.12+dif*1.05)+base*borda*.2+vec3(1.,1.,.92)*esp;
    c=mix(c,laranja*(.62+.5*dif+s2*.35),clamp(calor*1.25-.05,0.,1.)*.95);
    c=mix(c,vec3(.0036,.0036,.0040)+vec3(.02)*dif*dif+vec3(.5,.62,.2)*esp*.1,uEscuro); // areia preta, para o fundo limão
    vCor=vec4(c,1.);
  }
}`;
const GRAO_F = `#version 300 es
precision mediump float;in vec4 vCor;out vec4 o;void main(){o=vCor;}`;

/* ---------- casas: um desenho em 2D vira um volume inflado ---------- */
const papel = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; return x; };
export function letras(linhas, asp, { larg = .86, alto = .5, centro = .16, prof = .085, fonte = '900', aperto = -.045, justo = false } = {}) {
  const W = 1400, H = Math.round(W / asp), x = papel(W, H); let fs = 300;
  const usa = f => { x.font = `${fonte} ${f}px Archivo, "Arial Black", sans-serif`; try { x.fontStretch = 'expanded'; } catch (e) {} try { x.letterSpacing = f * aperto + 'px'; } catch (e) {} };
  usa(fs); const maior = Math.max(...linhas.map(l => x.measureText(l).width)); fs = Math.min(fs * W * larg / maior, H * alto / linhas.length); usa(fs);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (justo) { // cada linha com o seu tamanho, todas com a mesma largura, como cartaz
    const f = linhas.map(l => { usa(100); return 100 * W * larg / x.measureText(l).width; }), t = f.reduce((a, b) => a + b * .9, 0); let y = H * (.5 - centro / 2) - t / 2; f.forEach((v, i) => { usa(v); x.fillText(linhas[i], W / 2, y + v * .45); y += v * .9; }); return inflar(x, prof, Math.min(...f) * .05);
  }
  linhas.forEach((l, i) => x.fillText(l, W / 2, H * (.5 - centro / 2) + (i - (linhas.length - 1) / 2) * fs * .9));
  return inflar(x, prof, fs * .045);
}
export function inflar(x, prof, borrao) {
  const { width: W, height: H } = x.canvas, cheio = x.getImageData(0, 0, W, H).data;
  // versão desfocada: a inclinação dela vira a curvatura da peça
  const y = papel(W, H); y.filter = `blur(${borrao}px)`; y.drawImage(x.canvas, 0, 0);
  let mole = y.getImageData(0, 0, W, H).data; if (!('filter' in y)) mole = cheio;
  const dentro = []; let xm = 1;
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (cheio[(j * W + i) * 4 + 3] > 127) { dentro.push(j * W + i); xm = Math.max(xm, Math.abs(i - W / 2)); }
  const esc = 2 / H, A = i => mole[i * 4 + 3] / 255, f = borrao * 1.2;
  return { larg: xm * esc, semear(casa, norma, total) {
    for (let n = 0; n < total; n++) {
      const k = dentro[Math.random() * dentro.length | 0] || 0, i = k % W, j = k / W | 0, r = Math.random();
      const gx = A(k + 2) - A(k - 2), gy = A(k + 2 * W) - A(k - 2 * W), m = Math.max(0, A(k) - .5) * 2, incha = Math.sqrt(Math.min(1, m * 1.15)), frente = r < .8 ? 1 : -1, o = n * 4;
      casa[o] = (i + Math.random() - W / 2) * esc; casa[o + 1] = (H / 2 - j - Math.random()) * esc; casa[o + 2] = frente * prof * (.25 + .75 * incha) * (r > .93 ? Math.random() : 1); casa[o + 3] = Math.random();
      const nx = -gx * f, ny = gy * f, nz = frente * (.25 + incha), q = Math.hypot(nx, ny, nz) || 1;
      norma[o] = nx / q * 127; norma[o + 1] = ny / q * 127; norma[o + 2] = nz / q * 127; norma[o + 3] = 0;
    }
  } };
}

/* a mesma areia desenhada uma vez só, pelo processador: para quem está sem placa de vídeo ou pediu menos movimento */
export function foto(cv, g, { n = 170000, giro = -.42, tomba = .2, cam = 4.3 } = {}) {
  const D = Math.min(devicePixelRatio || 1, 2), W = cv.width = Math.round(cv.clientWidth * D), H = cv.height = Math.round(cv.clientHeight * D), x = cv.getContext('2d'); if (!x || !W || !H) return;
  const casa = new Float32Array(n * 4), norma = new Int8Array(n * 4), im = x.createImageData(W, H), cores = new Uint32Array(im.data.buffer), fundo = new Float32Array(W * H).fill(-99), cy = Math.cos(giro), sy = Math.sin(giro), cx = Math.cos(tomba), sx = Math.sin(tomba), t = Math.max(1, Math.round(D * 1.2)), R = Math.random;
  const gira = (a, b, c) => [cy * a + sy * c, sx * sy * a + cx * b - sx * cy * c, -cx * sy * a + sx * b + cx * cy * c]; g.semear(casa, norma, n);
  for (let i = 0; i < n; i++) {
    const o = i * 4, solto = R() < .07, d = solto ? R() * R() * .9 : 0, p = gira(casa[o] + (R() - .3) * d, casa[o + 1] + (R() - .3) * d, casa[o + 2] + (R() - .5) * d), nm = gira(norma[o] / 127 + (R() - .5) * .75, norma[o + 1] / 127 + (R() - .5) * .75, norma[o + 2] / 127 + (R() - .5) * .75);
    const z = cam - p[2], X = Math.round((p[0] * cam / z * H / 2 + W / 2)), Y = Math.round(H / 2 - p[1] * cam / z * H / 2); if (X < 0 || Y < 0 || X >= W - t || Y >= H - t || fundo[Y * W + X] > p[2]) continue;
    const l = [.3, .5, .9], m = (Math.hypot(...l) || 1) * (Math.hypot(...nm) || 1), dif = Math.max(0, (nm[0] * l[0] + nm[1] * l[1] + nm[2] * l[2]) / m), luz = solto ? .3 + R() * .5 : Math.min(1, .14 + dif * 1.12), s = R(), c = s > .96 ? [255, 107, 61] : s < (casa[o] / g.larg * .5 + .5) * .9 ? [210, 255, 58] : [241, 241, 236];
    const cor = 255 << 24 | c[2] * luz << 16 | c[1] * luz << 8 | c[0] * luz; for (let j = 0; j < t; j++) for (let k = 0; k < t; k++) { const q = (Y + j) * W + X + k; cores[q] = cor; fundo[q] = p[2]; }
  }
  x.putImageData(im, 0, 0);
}

/* placa sofrendo: primeiro menos grãos, depois menos pixels */
export function aliviar(s, k = .62) { if (s.n > 65536) s.n = Math.round(Math.max(65536, s.n * k)); else if (s.nitidez > .52) s.nitidez *= .8; else if (s.n > 32768) s.n = 32768; else return; s.qps = 50; }

export function criarAreia(cv, { max = 1 << 20, n = 1 << 18, px = 1.5, brilho = .85, poeira = .14, agita = .1, cor = -1, cam = 3.4, raio = .155, chao = -9, gira = 0, tomba = 0, espalha = 1.2, fixo = false, vento = .42, forcar = false, aoVivo, antesDoQuadro } = {}) {
  if (/[?&]gpu=0/.test(location.search)) return null; // para testar a página sem placa de vídeo
  const gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const { nome: placa, sim: fraca } = semPlaca(gl);
  if (!forcar && fraca) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return null; } // sem placa de vídeo, quem chamou usa a versão simples
  const relogio = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const programa = oficina(gl), luzes = criarBrilho(gl, programa);
  const pMove = programa(MOVE, VAZIO, ['vPos', 'vVel']), pGrao = programa(GRAO_V, GRAO_F);

  // memória: dois jogos de posição e velocidade (lê de um, escreve no outro) e a casa de cada grão
  let cap = 0, pos, vel, bCasa, bNorma, vaos, tf, lado = 0, larg = 1;
  const soltos = () => Math.floor(cap * poeira);
  const FATIA = 49152, tCasa = new Float32Array(FATIA * 4), tNorma = new Int8Array(FATIA * 4), tPos = new Float32Array(FATIA * 4), tVel = new Float32Array(FATIA * 4);
  let obra = null, cheios = 0;
  function alocar(total) {
    [...(pos || []), ...(vel || []), bCasa, bNorma].forEach(b => b && gl.deleteBuffer(b)); (vaos || []).forEach(v => gl.deleteVertexArray(v)); if (tf) gl.deleteTransformFeedback(tf);
    const cria = (n, uso) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n, uso); return b; };
    cap = total; cheios = 0; lado = 0; pos = [0, 1].map(() => cria(cap * 16, gl.DYNAMIC_COPY)); vel = [0, 1].map(() => cria(cap * 16, gl.DYNAMIC_COPY)); bCasa = cria(cap * 16, gl.STATIC_DRAW); bNorma = cria(cap * 4, gl.STATIC_DRAW);
    vaos = [0, 1].map(k => { const v = gl.createVertexArray(); gl.bindVertexArray(v); [pos[k], vel[k], bCasa].forEach((b, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 0, 0); }); gl.bindBuffer(gl.ARRAY_BUFFER, bNorma); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.BYTE, true, 0, 0); gl.bindVertexArray(null); return v; });
    tf = gl.createTransformFeedback(); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  function construir() {
    if (!obra) return; const ini = obra.feito, q = Math.min(FATIA, cap - ini), sobe = (b, d, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, ini * n, d, 0, q * 4); };
    obra.g.semear(tCasa, tNorma, q); sobe(bCasa, tCasa, 16); sobe(bNorma, tNorma, 4);
    if (ini >= cheios) { // grão novo chega de fora da tela
      for (let i = 0; i < q; i++) { const a = Math.random() * 6.2832, r = espalha * (.6 + Math.random()), o = i * 4; tPos[o] = tCasa[o] * .2 + Math.cos(a) * r * 1.6; tPos[o + 1] = Math.sin(a) * r; tPos[o + 2] = (Math.random() - .5) * 2.2; tPos[o + 3] = Math.random(); }
      sobe(pos[lado], tPos, 16); sobe(vel[lado], tVel, 16); cheios = ini + q;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null); obra.feito += q; if (obra.feito >= cap) obra = null;
  }
  let W = 0, H = 0, D = 1;
  function medir() {
    const r = cv.getBoundingClientRect(), l = cv.clientWidth || r.width, a = cv.clientHeight || r.height; D = Math.min(devicePixelRatio || 1, 2) * S.nitidez; const w = Math.max(2, Math.round(l * D)), h = Math.max(2, Math.round(a * D));
    if (w === W && h === H) return; W = w; H = h; cv.width = W; cv.height = H;
    luzes.medir(W, H);
  }

  const S = { n: Math.min(n, max), solta: 0, visivel: false, qps: 60, msGpu: 0, giro: [0, 0], agita, cor, gira, tomba, brilho, desl: [0, 0], grupo: -1, puxa: [0, 0, 0], apaga: .3, escuro: 0, mexe: 1, calma: 1, luz: null, po: 1, tam: 1, nitidez: 1, morto: false };
  let mx = 9, my = 9, vx = 0, forca = 0, mira = [0, 0], volta = 0, boom = null, luz = [0, .4, .9], tocou = 0, T = 0, muda = [0, 0, 0], antes = 0, rodando = false, qAberta = null, qFila = [];
  function desenha(dt) {
    const nPo = Math.floor(S.n * poeira), nGr = S.n - nPo, iPo = cap - soltos(); // grãos firmes no começo do buffer, poeira no fim
    const faixas = [[0, Math.min(nGr, iPo, cheios), 0], [iPo, Math.min(nPo, Math.max(0, cheios - iPo)), 1]];
    const [ry, rx] = S.giro, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), rot = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
    // 1. física
    gl.useProgram(pMove.p); const u = pMove.u; gl.uniform1f(u.uT, T); gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uSolta, S.solta); gl.uniform1f(u.uLarg, larg); gl.uniform1f(u.uAgita, S.agita); gl.uniform1f(u.uGrupo, S.grupo); gl.uniform3f(u.uPuxa, ...S.puxa); gl.uniform3f(u.uCaixa, ...(fixo ? [W / H * 1.15, 1.25, 1.6] : [larg * 1.3 + .5, 1.4, 2]));
    gl.uniform3f(u.uMuda, rot[0] * muda[0] + rot[1] * muda[1], rot[3] * muda[0] + rot[4] * muda[1], rot[6] * muda[0] + rot[7] * muda[1]); muda = [0, 0, 0]; gl.uniformMatrix3fv(u.uRot, false, rot); // mesmo ponto da tela, já nas coordenadas da peça nova
    gl.uniform4f(u.uMouse, mx - S.desl[0], my - S.desl[1], 1 / (raio * raio), forca * S.mexe); gl.uniform4f(u.uBoom, ...(boom || [0, 0, 0, 1])); boom = null;
    gl.enable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(vaos[lado]); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
    for (const [ini, q, po] of faixas) { if (!q) continue; gl.uniform1f(u.uPoeira, po); [pos[1 - lado], vel[1 - lado]].forEach((b, i) => gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, i, b, ini * 16, q * 16)); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, ini, q); gl.endTransformFeedback(); }
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); lado = 1 - lado;
    // 2. grãos
    luzes.abrir();
    gl.useProgram(pGrao.p); const g = pGrao.u; gl.uniformMatrix3fv(g.uRot, false, rot); gl.uniform3f(g.uLuz, ...luz); gl.uniform1f(g.uCam, cam); gl.uniform1f(g.uAsp, W / H); gl.uniform1f(g.uLarg, larg); gl.uniform1f(g.uCor, S.cor); gl.uniform2f(g.uDesl, ...S.desl); gl.uniform1f(g.uGrupo, S.grupo); gl.uniform1f(g.uApaga, S.apaga); gl.uniform1f(g.uEscuro, S.escuro); gl.uniform1f(g.uVento, vento); gl.uniform1f(g.uT, T); gl.uniform1f(g.uChao, chao); gl.uniform1f(g.uSolta, S.solta); gl.uniform1f(g.uTeto, 3.2 * D);
    const dens = Math.min(1.6, Math.max(.8, Math.sqrt((W * H) / 1.6e6) * Math.pow(262144 / S.n, .16))); gl.uniform1f(g.uPx, px * dens * S.tam); gl.uniform1f(g.uGanho, S.po * Math.min(1.4, .55 * Math.pow(262144 / S.n, .5)));
    gl.bindVertexArray(vaos[lado]); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.uniform1f(g.uPoeira, 0); gl.drawArrays(gl.POINTS, 0, faixas[0][1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniform1f(g.uPoeira, 1); if (faixas[1][1] && S.escuro < .5) gl.drawArrays(gl.POINTS, iPo, faixas[1][1]); gl.disable(gl.DEPTH_TEST);
    luzes.fechar(S.brilho * (1 - S.escuro));
  }
  // tempo real de GPU, quando o navegador deixa medir
  function abreRelogio() { if (!relogio || qAberta || qFila.length > 3) return; qAberta = gl.createQuery(); gl.beginQuery(relogio.TIME_ELAPSED_EXT, qAberta); }
  function fechaRelogio() { if (qAberta) { gl.endQuery(relogio.TIME_ELAPSED_EXT); qFila.push(qAberta); qAberta = null; }
    while (qFila.length && gl.getQueryParameter(qFila[0], gl.QUERY_RESULT_AVAILABLE)) { const q = qFila.shift(); if (!gl.getParameter(relogio.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; S.msGpu += (ms - S.msGpu) * .15; } gl.deleteQuery(q); } }
  function laco(t) {
    if (!S.visivel || S.morto || document.hidden) { rodando = false; return; }
    rodando = true; const bruto = antes ? t - antes : 16; antes = t; const dt = Math.min(.033, bruto / 1000); T += dt; if (bruto < 250) S.qps += (1000 / Math.max(bruto, 1) - S.qps) * .06;
    const parado = t - tocou > 2600; // sem ninguém mexendo, a luz passeia sozinha
    const alvo = S.luz || (parado ? [Math.sin(T * .55) * larg * 1.1, .35 + Math.sin(T * .8) * .3, .75] : [mx * .9, my * .9 + .1, .62]); luz = luz.map((v, i) => v + (alvo[i] - v) * Math.min(1, dt * (parado ? 1.6 : 7)));
    if (antesDoQuadro) antesDoQuadro(S, dt);
    const vai = S.gira ? Math.sin(T * S.gira) * .75 : Math.sin(T * .35) * .13; volta += ((parado || fixo ? vai + mira[0] * (fixo ? .16 : 0) : mira[0] * (S.gira ? .8 : .3)) * S.calma - volta) * Math.min(1, dt * 3); S.giro[0] = volta + (S.vira || 0);
    S.giro[1] += (S.tomba + (parado ? Math.cos(T * .28) * .05 : -mira[1] * .17) * S.calma - S.giro[1]) * Math.min(1, dt * 3);
    forca += ((vx > 0 ? 9 + Math.min(vx, 3) * 13 : 0) - forca) * Math.min(1, dt * 10); vx *= Math.exp(-dt * 2.4); if (vx < .02) vx = 0;
    medir(); construir(); abreRelogio(); desenha(dt); fechaRelogio(); if (aoVivo) aoVivo(S); requestAnimationFrame(laco);
  }
  const area = fixo ? window : cv.parentElement, local = e => { const r = cv.getBoundingClientRect(), k = r.height / 2; return [(e.clientX - r.left - r.width / 2) / k, (r.height / 2 - (e.clientY - r.top)) / k, r.width / r.height]; };
  const mexe = e => { const [x, y, a] = local(e); if (mx < 8) vx = Math.min(4, vx + Math.hypot(x - mx, y - my) * 5 + .25); mx = x; my = y; mira = [x / a, y]; tocou = performance.now(); };
  area.addEventListener('pointermove', mexe, { passive: true }); area.addEventListener('pointerleave', () => { mx = my = 9; mira = [0, 0]; vx = 0; tocou = 0; });
  area.addEventListener('pointerdown', e => { if (fixo && e.target.closest('a, button, input, label, [data-zoom], .jg, .st, .raio, .term')) return; const [x, y] = local(e); boom = [x - S.desl[0], y - S.desl[1], fixo ? 3.4 : 5.2, 1 / (.55 * .55)]; tocou = performance.now(); });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S.morto = true; cv.dispatchEvent(new CustomEvent('areia-caiu')); });
  const acorda = () => { if (S.visivel && !rodando && cap && !document.hidden) { antes = 0; requestAnimationFrame(laco); } };
  document.addEventListener('visibilitychange', acorda);
  if (!fixo) new IntersectionObserver(es => { S.visivel = es[es.length - 1].isIntersecting; acorda(); }).observe(cv);
  medir();
  return Object.defineProperties(S, Object.getOwnPropertyDescriptors({
    get cap() { return cap; }, get asp() { return W / H; },
    get cheios() { return Math.min(S.n, cheios); }, placa,
    /* g: semeador (letras ou forma). total: quantos grãos. Mesmo total = os grãos que existem mudam de casa */
    alvo(g, total) { larg = g.larg; if (total && total !== cap) { alocar(total); S.n = total; } obra = { g, feito: 0 }; if (S.visivel && !rodando) { antes = 0; requestAnimationFrame(laco); } },
    /* troca o lugar da peça na tela sem que nenhum grão salte: eles voam de onde estão */
    mudar(x, y) { muda[0] += S.desl[0] - x; muda[1] += S.desl[1] - y; S.desl = [x, y]; }, acorda,
    explode(x = 0, y = 0, f = 5, r = .9) { boom = [x, y, f, 1 / (r * r)]; },
    erroGl: () => gl.getError(),
  }));
}
