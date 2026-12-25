/* O corredor dos projetos: cada ponto da tela é um raio de luz que sai do olho, bate no chão, na parede ou em um painel.
   As telas são as imagens reais dos sistemas e são elas que iluminam o corredor: a cor do piso vem do que está na tela. */
import { oficina, oficinaCalma, criarBrilho, semPlaca } from './brilho.js';

const LARG = 5.4, ALT = 5.6;
const COMUM = `
#define N 8
uniform vec4 uC[N],uS[N],uL[N];uniform vec2 uN[N];uniform vec3 uO;uniform mat3 uM;uniform vec2 uTan,uDes;uniform float uT,uFim;`;
const VERT = `#version 300 es
layout(location=0) in vec2 p;out vec2 uv;void main(){uv=p;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `#version 300 es
precision highp float;precision highp sampler2DArray;
in vec2 uv;out vec4 saida;${COMUM}
uniform sampler2DArray uTelas,uAltos;uniform sampler2D uFilme;uniform vec2 uPx;
const float W=${LARG.toFixed(2)},H=${ALT.toFixed(2)};
const vec3 LIMA=vec3(.645,1.,.045);
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
vec3 porta(vec2 q){float b=smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x)*smoothstep(1.,.965,q.y);return LIMA*vec3(1.06,1.,2.4)*(.62+.38*b);}
// cor de um ponto do painel. nivel: quanto mais alto, mais borrado
vec3 cor(int i,vec2 q,float nivel){
  vec2 u=vec2(q.x,1.-q.y);vec4 l=uL[i];float tp=uS[i].z;vec3 c;
  if(tp<.5)c=mix(textureLod(uTelas,vec3(u,l.x),nivel).rgb,textureLod(uTelas,vec3(u,l.y),nivel).rgb,l.z);
  else if(tp<1.5)c=textureLod(uFilme,u,nivel).rgb;
  else if(tp<2.5)c=textureLod(uAltos,vec3(u.x,l.y+u.y*l.z,l.x),nivel).rgb;
  else c=porta(q);
  return c*uS[i].w;
}
struct Alvo{float t;int i;vec2 q;float f;};
Alvo cruza(vec3 o,vec3 d){
  Alvo a=Alvo(1e5,-1,vec2(0.),0.);
  for(int i=0;i<N;i++){vec3 n=vec3(uN[i].x,0.,uN[i].y);float dn=dot(d,n),t=dot(uC[i].xyz-o,n)/dn;
    if(t>.02&&t<a.t){vec3 p=o+d*t-uC[i].xyz;vec2 q=vec2(dot(p,vec3(n.z,0.,-n.x)),p.y);vec2 m=uS[i].xy*.5+(uS[i].z<2.5?.045:0.);if(abs(q.x)<m.x&&abs(q.y)<m.y)a=Alvo(t,i,q/uS[i].xy+.5,dn);}}
  return a;
}
// luz que chega em um ponto, vinda de todos os painéis: procura o pedaço de tela mais perto e usa a cor dele
vec3 luz(vec3 p,vec3 n){
  vec3 s=vec3(0.);
  for(int i=0;i<N;i++){
    vec3 m=vec3(uN[i].x,0.,uN[i].y),r=vec3(m.z,0.,-m.x),d=p-uC[i].xyz;if(dot(d,m)<=0.)continue;
    vec2 z=uS[i].xy,q=clamp(vec2(dot(d,r),d.y),-z*.5,z*.5);vec3 L=mix(uC[i].xyz+r*q.x+vec3(0.,q.y,0.),uC[i].xyz,.4)-p;
    float d2=dot(L,L),v=inversesqrt(d2),a=max(dot(n,L)*v,0.)*(.22+.78*max(-dot(m,L)*v,0.)),ar=z.x*z.y;
    s+=cor(i,q/z+.5,6.)*a*ar/(3.1416*d2+ar*.35);
  }
  return s;
}
// riscos de luz: um arco a cada sete metros e uma linha limão no pé da parede
vec3 riscos(vec3 p,float t,bool lado){
  float g=.018+t*.0013,z=abs(fract(p.z/7.)-.5)*7.;vec3 c=vec3(.78,.82,.68)*smoothstep(g,g*.3,z)*.5;
  if(lado)c+=LIMA*smoothstep(g+.012,g*.3,abs(p.y-.07))*.95;
  return c*exp(-t*.034);
}
vec3 parede(vec3 p,vec3 n,float t,bool lado){
  vec2 k=lado?p.zy:p.zx;float m=.55+.55*vn(k*vec2(.9,1.6))+.25*vn(k*9.),junta=smoothstep(.0,.03,abs(fract(k.x/3.5)-.5)*3.5)*smoothstep(0.,.03,abs(k.y-2.8));
  return luz(p,n)*.85*m*mix(.4,1.,junta)+riscos(p,t,lado);
}
void main(){
  vec3 rd=normalize(uM*vec3((uv-uDes)*uTan,-1.)),ro=uO;
  float tx=((rd.x>0.?W:-W)-ro.x)/rd.x,ty=((rd.y>0.?H:0.)-ro.y)/rd.y,tz=rd.z<0.?(uFim-ro.z)/rd.z:1e5,t=min(min(tx,ty),tz);
  Alvo a=cruza(ro,rd);vec3 col;
  float px=0.,dentro=0.;
  if(a.i>=0){
    vec2 e=abs(a.q-.5)*uS[a.i].xy-uS[a.i].xy*.5;px=a.t*uPx.y*1.3;dentro=a.f<0.?smoothstep(px,-px,max(e.x,e.y)):0.;
    // tamanho do pixel na tela do painel: dois raios vizinhos dizem quanto borrar em cada direção
    vec3 n=vec3(uN[a.i].x,0.,uN[a.i].y),r=vec3(n.z,0.,-n.x),c=uC[a.i].xyz;float k=dot(c-ro,n);
    vec3 dx=normalize(uM*vec3((uv+vec2(uPx.x*2.,0.)-uDes)*uTan,-1.)),dy=normalize(uM*vec3((uv+vec2(0.,uPx.x*2.*uTan.x/uTan.y)-uDes)*uTan,-1.));
    vec3 pa=ro+dx*(k/dot(dx,n))-c,pb=ro+dy*(k/dot(dy,n))-c;vec2 z=uS[a.i].xy,qa=vec2(dot(pa,r),pa.y)/z+.5-a.q,qb=vec2(dot(pb,r),pb.y)/z+.5-a.q,q=clamp(a.q,.001,.999),u=vec2(q.x,1.-q.y);
    qa.y=-qa.y;qb.y=-qb.y;vec4 l=uL[a.i];float tp=uS[a.i].z;vec3 im;
    if(tp<.5)im=mix(textureGrad(uTelas,vec3(u,l.x),qa,qb).rgb,textureGrad(uTelas,vec3(u,l.y),qa,qb).rgb,l.z);
    else if(tp<1.5)im=textureGrad(uFilme,u,qa,qb).rgb;
    else if(tp<2.5)im=textureGrad(uAltos,vec3(u.x,l.y+u.y*l.z,l.x),qa*vec2(1.,l.z),qb*vec2(1.,l.z)).rgb;
    else im=porta(q);
    col=mix(vec3(.02,.021,.018)+vec3(.35,.5,.06)*smoothstep(px*1.6,0.,abs(max(e.x,e.y)-.045))*uS[a.i].w,im*uS[a.i].w,dentro);
    t=a.t;
  }else{
    vec3 p=ro+rd*t;
    if(t==ty&&rd.y<0.){ // chão polido: difuso fraco e reflexo borrado com manchas
      float man=vn(p.xz*1.3)*.6+vn(p.xz*5.1)*.4,asp=mix(.006,.075,man*man),cs=max(-rd.y,0.),F=.1+.8*pow(1.-cs,3.2),ru=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec3 s=vec3(0.);
      for(int k=0;k<4;k++){
        float g=(float(k)+ru)/4.,b=fract(ru*7.13+float(k)*.618);vec3 r=reflect(rd,normalize(vec3((g-.5)*asp,1.,(b-.5)*asp*2.8)));r.y=abs(r.y);
        Alvo h=cruza(p,r);if(h.i>=0&&h.f<0.)s+=cor(h.i,clamp(h.q,0.,1.),clamp(log2(h.t*asp*150.+1.),0.,6.))*exp(-h.t*.045);
        else if(h.i<0){float qx=((r.x>0.?W:-W)-p.x)/r.x,qy=(H-p.y)/max(r.y,1e-3),qt=min(qx,qy);s+=riscos(p+r*qt,t+qt,qx<qy);}
      }
      float juntas=smoothstep(.0,.02,abs(fract(p.x/1.8+.5)-.5)*1.8)*smoothstep(.0,.02,abs(fract(p.z/1.8)-.5)*1.8);
      col=luz(p,vec3(0.,1.,0.))*.17*(.6+.8*man)*mix(.4,1.,juntas)+s*.25*F*1.35*mix(.55,1.,juntas);
    }else if(t==ty)col=parede(p,vec3(0.,-1.,0.),t,false)*.7;
    else if(t==tz)col=vec3(.01)+luz(p,vec3(0.,0.,1.))*.1;
    else col=parede(p,vec3(rd.x>0.?-1.:1.,0.,0.),t,true);
  }
  float fz=(ro.z+rd.z*t)-uFim;col=mix(col,vec3(.004,.0055,.0025)+LIMA*.055*exp(-max(fz,0.)*.16),(1.-exp(-t*.021))*(1.-dentro*.7));
  saida=vec4(max(col+(h1(gl_FragCoord.xy+7.)-.5)*.0022,0.),1.);
}`;
/* poeira no ar: a mesma areia do topo, boiando na luz das telas */
const PO_V = `#version 300 es
precision highp float;${COMUM}
uniform float uTam;out vec3 vCor;
float h(float n){return fract(sin(n*91.3458)*47453.5453);}
void main(){
  float i=float(gl_VertexID),s=h(i*.731+.2),z=h(i*.377+.5)*30.+sin(uT*.13+i)*.3;
  vec3 p=vec3((h(i*.173+.1)-.5)*${(LARG * 2).toFixed(2)}+sin(uT*.21+i*1.7)*.2,mod(h(i*.291+.3)*${ALT.toFixed(2)}+uT*(.02+s*.05),${ALT.toFixed(2)}),0.);p.z=uO.z-mod(uO.z-z,30.);
  vec3 v=transpose(uM)*(p-uO);float a=smoothstep(.25,1.2,-v.z)*smoothstep(26.,14.,-v.z);
  vec3 l=vec3(.02);
  for(int k=0;k<N;k++){vec3 m=vec3(uN[k].x,0.,uN[k].y),d=p-uC[k].xyz;float f=dot(d,m);l+=vec3(1.)*uS[k].w*smoothstep(0.,.6,f)/(1.+dot(d,d)*.42);
    float e=dot(uC[k].xyz-uO,m)/dot(p-uO,m);vec3 q=uO+(p-uO)*e-uC[k].xyz;if(e>0.&&abs(q.y)<uS[k].y*.5&&length(q.xz)<uS[k].x*.5)a*=e<1.?0.:.1;} // atrás de um painel não aparece
  vec3 c=s<.42?vec3(.645,1.,.045):s>.95?vec3(1.,.125,.03):vec3(.89,.89,.85);
  vCor=c*l*a*(.35+h(i*.57)*.9);gl_Position=vec4(v.xy/uTan+uDes*-v.z,0.,-v.z);gl_PointSize=clamp(uTam/-v.z*(.5+s),1.,uTam);if(v.z>-.25)gl_Position=vec4(9.,9.,9.,1.);
}`;
const PO_F = `#version 300 es
precision mediump float;in vec3 vCor;out vec4 o;void main(){vec2 d=gl_PointCoord-.5;o=vec4(vCor*smoothstep(.25,.05,dot(d,d)),0.);}`;

export async function iniciarCorredor({ $, $$, sec, cel, pt, FORCAR }) {
  const cv = $('#hall-cv'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return null; const placa = semPlaca(gl); if (placa.sim && !FORCAR) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return null; }
  const programa = oficina(gl), calma = oficinaCalma(gl), [pH, pP] = await Promise.all([calma(VERT, FRAG), calma(PO_V, PO_F)]), luzes = criarBrilho(gl, programa), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const vao = gl.createVertexArray(), vazio = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);

  /* ---------- painéis: um por projeto, alternando os lados; três altos para os sites; a porta no fim ---------- */
  const fimEl = $('.hl-fim', sec.el), obras = $$('.hl', sec.el), VAO = 9.4, leve = cel(), TW = leve ? 640 : 1280, TH = TW * .625, paineis = [], camadas = [];
  obras.forEach((a, i) => { const alto = $('[data-alto]', a), lado = a.dataset.lado === 'd' ? 1 : -1, w = alto ? 2.25 : 5.1, h = alto ? 4 : 5.1 * .625, ims = alto ? [] : $$('.hl-f img', a), ini = camadas.length; camadas.push(...ims);
    paineis.push({ c: [lado * 2.75, alto ? 2.6 : 2.5, -(6 + i * VAO)], yaw: -lado * .62, w, h, tipo: alto ? 1 : 0, lado, n: ims.length, ini, l: [ini, ini, 0], luz: .06, passo: i + 1, box: $('.hl-f', a), pronto: false }); });
  const zS = -(6 + obras.length * VAO + 1), altos = $$('.hl-tr img', sec.el);
  altos.forEach((im, k) => paineis.push({ c: [(k - 1) * 2.2, 2.55, zS + (k === 1 ? -.35 : 0)], yaw: (1 - k) * .24, w: 1.95, h: 4.1, tipo: 2, l: [k, 0, (4.1 / 1.95) * 800 / 3000], luz: .06, passo: obras.length + 1, y0: 2.55, pronto: false }));
  const fim = zS - 12; paineis.push({ c: [0, 2.6, fim + .03], yaw: 0, w: 3.6, h: 5, tipo: 3, l: [0, 0, 0], luz: .8, passo: 0, pronto: true });
  const N = 8; while (paineis.length < N) paineis.push({ c: [0, -99, 99], yaw: 0, w: .01, h: .01, tipo: 3, l: [0, 0, 0], luz: 0, passo: 99, pronto: false });

  /* ---------- texturas ---------- */
  const tex = (alvo, w, h, c) => { const t = gl.createTexture(); gl.bindTexture(alvo, t); const nv = Math.floor(Math.log2(Math.max(w, h))) + 1; if (alvo === gl.TEXTURE_2D_ARRAY) gl.texStorage3D(alvo, nv, gl.SRGB8_ALPHA8, w, h, c);
    gl.texParameteri(alvo, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(alvo, gl.TEXTURE_MAG_FILTER, gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(alvo, k, gl.CLAMP_TO_EDGE)); if (aniso) gl.texParameteri(alvo, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const AW = leve ? 400 : 800, AH = AW * 3.75, tT = tex(gl.TEXTURE_2D_ARRAY, TW, TH, Math.max(1, camadas.length)), tA = tex(gl.TEXTURE_2D_ARRAY, AW, AH, Math.max(1, altos.length)), tF = tex(gl.TEXTURE_2D, 1, 1);
  const lona = document.createElement('canvas'), lx = lona.getContext('2d');
  const pinta = async (t, w, h, k, im) => { im.loading = 'eager'; await im.decode(); if (gl.isContextLost()) return; lona.width = w; lona.height = h; lx.drawImage(im, 0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, lona); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };
  const filme = src => { gl.bindTexture(gl.TEXTURE_2D, tF); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); };
  const folga = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 40)))(r, { timeout: 200 })), video = $('video', sec.el), pV = paineis.find(p => p.tipo === 1); let quadroV = -1;
  (async () => { // uma por vez, para a rolagem não travar
    if (pV) { const im = $('img', pV.box); im.loading = 'eager'; await im.decode().then(() => { filme(im); pV.pronto = true; }).catch(() => {}); }
    for (const p of paineis) if (p.tipo === 0) for (let k = 0; k < p.n; k++) { await folga(); await pinta(tT, TW, TH, p.ini + k, camadas[p.ini + k]).then(() => { p.pronto = true; p.tem = k + 1; }).catch(() => {}); }
    for (let k = 0; k < altos.length; k++) { await folga(); await pinta(tA, AW, AH, k, altos[k]).then(() => { paineis[obras.length + k].pronto = true; }).catch(() => {}); }
  })();

  /* ---------- câmera: uma pose por passo, e o caminho entre elas ---------- */
  let poses = [], W = 0, H = 0, escala = 1, tan = [1, 1];
  function medir() {
    const D = Math.min(devicePixelRatio || 1, 1.5) * escala, w = Math.max(2, Math.round(cv.clientWidth * D)), h = Math.max(2, Math.round(cv.clientHeight * D)); if (w === W && h === H) return; W = w; H = h; cv.width = w; cv.height = h; luzes.medir(w, h);
    const c = cel(), asp = w / h, tv = c ? .82 : .47; tan = [tv * asp, tv]; const margem = c ? .1 : .088;
    const olha = (p, fw, fh, giro) => { const d = Math.max(p.w / (2 * tan[0] * fw), p.h / (2 * tan[1] * fh)), y = p.yaw + giro; return { p: [p.c[0] + Math.sin(y) * d, p.c[1], p.c[2] + Math.cos(y) * d], yaw: y, pit: 0, des: [c ? 0 : p.lado * (1 - margem - p.w / (2 * tan[0] * d)), c ? .44 : 0] }; };
    poses = [{ p: [.5, 1.8, 6.2], yaw: .05, pit: .035, des: [c ? 0 : .12, c ? .24 : .12] }, ...paineis.slice(0, obras.length).map(p => olha(p, c ? .9 : .54, c ? .42 : .76, p.lado * .2))];
    const dS = Math.max(6.6 / (2 * tan[0] * (c ? .95 : .6)), 4.1 / (2 * tan[1] * (c ? .44 : .66))); poses.push({ p: [0, 2.5, zS + dS], yaw: 0, pit: 0, des: [c ? 0 : .3, c ? .3 : .2] }, { p: [0, 2.6, fim + Math.min(1.7, 1.5 / tan[0])], yaw: 0, pit: 0, des: [0, 0] });
  }
  const suave = k => k * k * k * (k * (k * 6 - 15) + 10), prende = v => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k;
  const S = { visivel: false, qps: 60, get placa() { return placa.nome; }, get escala() { return escala; }, sp: 0 };
  let antes = 0, rodando = false, T = 0, ol = [0, 0], medida = 0; const uC = new Float32Array(N * 4), uS = new Float32Array(N * 4), uL = new Float32Array(N * 4), uN = new Float32Array(N * 2);
  function laco(t) {
    if (!S.visivel || document.hidden || gl.isContextLost()) { rodando = false; return; }
    rodando = true; const bruto = antes ? t - antes : 16; antes = t; const dt = Math.min(.05, bruto / 1000); T += dt; medir();
    if (bruto < 250) S.qps += (1000 / Math.max(1, bruto) - S.qps) * .06; if (t - medida > 1100) { if (medida && S.qps < 46 && escala > .5) { escala *= .8; S.qps = 60; } medida = t; } // máquina fraca: menos pixels, mesma cena
    const alvo = sec.p * (sec.n - 1); S.sp += (alvo - S.sp) * (Math.abs(alvo - S.sp) > 1.5 ? 1 : 1 - Math.exp(-dt * 7)); const i = Math.min(poses.length - 2, Math.floor(S.sp)), k = suave(prende((S.sp - i - .2) / .62)), A = poses[i], B = poses[i + 1], arco = Math.sin(Math.PI * k);
    ol[0] += (pt.x - ol[0]) * Math.min(1, dt * 3); ol[1] += (pt.y - ol[1]) * Math.min(1, dt * 3);
    const desvio = i > 0 && i <= obras.length ? -paineis[i - 1].lado * 1.05 * arco : 0; // passa ao lado do painel, não através dele
    const pos = [mix(A.p[0], B.p[0], k) + desvio + ol[0] * .16, mix(A.p[1], B.p[1], k) - ol[1] * .1 + Math.sin(T * .7) * .012, mix(A.p[2], B.p[2], k)], yaw = mix(A.yaw, B.yaw, k) - ol[0] * .035 + Math.sin(T * .31) * .004, pit = mix(A.pit, B.pit, k) - ol[1] * .02, des = [mix(A.des[0], B.des[0], k), mix(A.des[1], B.des[1], k)];
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pit), sx = Math.sin(pit), M = [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
    // painéis: acendem quando a pessoa chega perto, trocam de tela sozinhos, e os sites sobem para abrir a porta
    paineis.forEach((p, j) => {
      const perto = p.passo && p.pronto ? (S.sp > p.passo - .92 ? 1 : p.passo - S.sp < 1.5 && S.sp > .6 ? .17 : .36) : p.tipo === 3 && p.passo === 0 ? mix(.8, .5, prende(S.sp - sec.n + 2)) : 0; if (p.luz < .5 && perto === 1 && !p.pisca) p.pisca = T; if (perto < 1) p.pisca = 0; const acende = p.pisca && T - p.pisca < .5 ? (Math.sin((T - p.pisca) * 70) > -.2 ? .75 : .15) : 1; p.luz += (perto * acende - p.luz) * Math.min(1, dt * (p.pisca && T - p.pisca < .5 ? 24 : 5));
      if (p.tipo === 0 && p.tem > 1) { if (Math.abs(S.sp - p.passo) < .7) p.rel = (p.rel || 0) + dt; const ciclo = 3.1, q = (p.rel || 0) / ciclo, a = Math.floor(q) % p.tem; p.l = [p.ini + a, p.ini + (a + 1) % p.tem, prende((q % 1 - .8) / .2)]; }
      if (p.tipo === 2) { p.l[1] = (.5 - .5 * Math.cos(T * .16 + p.l[0] * 1.4)) * (1 - p.l[2]); p.c[1] = p.y0 + suave(prende((S.sp - p.passo - .16) / .34)) * 6; }
      uC.set([...p.c, 0], j * 4); uS.set([p.w, p.h, p.tipo, p.luz * (p.tipo === 3 ? 1 : .78)], j * 4); uL.set([...p.l, 0], j * 4); uN.set([Math.sin(p.yaw), Math.cos(p.yaw)], j * 2);
    });
    if (video && pV) { const vendo = Math.abs(S.sp - pV.passo) < 1.2; if (vendo && video.paused && !video.pedido) { video.pedido = true; video.preload = 'auto'; video.play().catch(() => {}); } else if (!vendo && !video.paused) { video.pause(); video.pedido = false; } if (vendo && video.readyState >= 2 && video.currentTime !== quadroV && !video.paused) { quadroV = video.currentTime; filme(video); } }
    const luzFim = prende((S.sp - (sec.n - 1) + .24) / .16); if (luzFim !== S.lf) { S.lf = luzFim; fimEl.style.setProperty('--luz', luzFim.toFixed(3)); }
    /* desenho */
    luzes.abrir(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const comum = u => { gl.uniform4fv(u['uC[0]'], uC); gl.uniform4fv(u['uS[0]'], uS); if (u['uL[0]']) gl.uniform4fv(u['uL[0]'], uL); gl.uniform2fv(u['uN[0]'], uN); gl.uniform3f(u.uO, ...pos); gl.uniformMatrix3fv(u.uM, false, M); gl.uniform2f(u.uTan, ...tan); gl.uniform2f(u.uDes, ...des); if (u.uT) gl.uniform1f(u.uT, T); if (u.uFim) gl.uniform1f(u.uFim, fim); };
    gl.useProgram(pH.p); comum(pH.u); gl.uniform2f(pH.u.uPx, 1 / W, 2 * tan[1] / H); [[tT, gl.TEXTURE_2D_ARRAY, 'uTelas'], [tA, gl.TEXTURE_2D_ARRAY, 'uAltos'], [tF, gl.TEXTURE_2D, 'uFilme']].forEach(([x, alvoT, n], q) => { gl.activeTexture(gl.TEXTURE2 + q); gl.bindTexture(alvoT, x); gl.uniform1i(pH.u[n], 2 + q); });
    gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pP.p); comum(pP.u); gl.uniform1f(pP.u.uTam, H * .011); gl.bindVertexArray(vazio); gl.drawArrays(gl.POINTS, 0, leve ? 1400 : 4200);
    luzes.fechar(.62, .8);
    // a área clicável acompanha o painel que está na frente
    const f = paineis[Math.round(S.sp) - 1]; if (f && f.box) { const cw = cv.clientWidth, ch = cv.clientHeight, n = [Math.cos(f.yaw), 0, -Math.sin(f.yaw)]; let a = 1e5, c = 1e5, d = -1e5, e = -1e5;
      for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const x = f.c[0] + n[0] * u * f.w - pos[0], y = f.c[1] + v * f.h - pos[1], z = f.c[2] + n[2] * u * f.w - pos[2], vx = M[0] * x + M[1] * y + M[2] * z, vy = M[3] * x + M[4] * y + M[5] * z, vz = Math.max(.1, -(M[6] * x + M[7] * y + M[8] * z)), X = (vx / vz / tan[0] + des[0] + 1) / 2 * cw, Y = (1 - (vy / vz / tan[1] + des[1])) / 2 * ch; a = Math.min(a, X); d = Math.max(d, X); c = Math.min(c, Y); e = Math.max(e, Y); }
      f.box.style.cssText = `transform:translate(${a.toFixed(1)}px,${c.toFixed(1)}px);width:${(d - a).toFixed(1)}px;height:${(e - c).toFixed(1)}px`; }
    requestAnimationFrame(laco);
  }
  const acorda = () => { if (S.visivel && !rodando && !document.hidden) { antes = 0; requestAnimationFrame(laco); } }; document.addEventListener('visibilitychange', acorda);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); sec.el.classList.remove('com-gl'); });
  S.rola = () => { if (sec.vista !== S.visivel) { S.visivel = sec.vista; if (!S.visivel && video) { video.pause(); video.pedido = false; } acorda(); } }; medir(); S.rola(); S.erroGl = () => gl.getError(); cv._hall = S;
  return S;
}
