/* As paredes do túnel são o código-fonte desta página, lido do próprio documento e projetado em um cilindro.
   Cada ponto da tela vira ângulo e profundidade; a velocidade borra o texto na direção do voo. */
const V = `#version 300 es
layout(location=0) in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const F = `#version 300 es
precision highp float;out vec4 o;
uniform sampler2D uTx;uniform vec2 uRes,uC;uniform float uZ,uVel,uPico,uGiro,uT,uTxL;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 p=(gl_FragCoord.xy-uC)/(uRes.y*.5);
  float cg=cos(uGiro),sg=sin(uGiro);p=mat2(cg,-sg,sg,cg)*p;p.y*=1.06;
  float r=length(p)+1e-4,lado=p.x>=0.?1.:-1.;
  float ang=atan(p.y,abs(p.x))/1.5707963;                 // -1 embaixo, 1 em cima, igual dos dois lados
  float fundo=.62/r;                                      // profundidade
  float linhas=.23;                                       // quanto da textura cabe em meia volta
  float v=.5-ang*linhas+(lado>0.?0.:.5);
  // o texto lê da esquerda para a direita nas duas paredes
  float esc=.2,dudr=esc*.62/(r*r);
  float px=2./uRes.y,lod=log2(max(max(dudr*px,linhas*.6366/r*px)*uTxL,1.));
  float passo=max(0.,uVel-.35)*.034;vec3 c=vec3(0.);float peso=0.,j=h(gl_FragCoord.xy+fract(uT)*61.);
  for(int i=0;i<9;i++){
    float k=(float(i)+j)/9.,w=1.-k*.55;
    float z=fundo+uZ-k*passo*(1.+fundo*.35);
    c+=textureLod(uTx,vec2(-lado*z*esc,v),max(0.,lod-.35)).rgb*w;peso+=w;
  }
  c/=peso;
  float neblina=exp(-fundo*mix(.52,.3,uPico)),perto=smoothstep(.1,.5,r);
  // anéis de luz que passam junto com o voo
  float anel=pow(.5+.5*cos((fundo+uZ)*2.6),70.)*(.05+uPico*.55);
  vec3 lima=vec3(.823,1.,.227);
  c=c*c*mix(1.15,2.7,min(1.,uVel*.16))*neblina*perto;
  c+=lima*anel*neblina*perto*.6;
  c+=lima*pow(uPico,3.)*.085/(r*5.+.25)*step(.001,uPico);
  o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.+vec3(.043,.043,.047),1.);
}`;

export function criarTunel(cv, codigo) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const s = (t, x) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, V)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, F)); gl.linkProgram(p); gl.useProgram(p);
  const u = n => gl.getUniformLocation(p, n), U = { res: u('uRes'), c: u('uC'), z: u('uZ'), vel: u('uVel'), pico: u('uPico'), giro: u('uGiro'), t: u('uT'), l: u('uTxL') };
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* papel de parede: o código em linhas corridas, com as cores do realce de sintaxe */
  const T = innerWidth < 700 ? 1024 : 2048, alt = T / 64, c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, T, T);
  x.font = `500 ${alt * .66}px "Geist Mono", ui-monospace, Consolas, monospace`; x.textBaseline = 'middle'; const cw = x.measureText('0').width, cabem = Math.floor(T / cw);
  const texto = codigo.replace(/\s+/g, ' ').trim(), re = /(\/\*.*?\*\/)|("[^"]*"|'[^']*'|`[^`]*`)|\b(const|let|return|if|else|for|new|function|async|await|of|in|class|import|from|export|try|catch|while|true|false|null)\b|([A-Za-z_$][\w$]*(?=\())/g;
  for (let l = 0; l < 64; l++) {
    const t = texto.substr((l * cabem) % Math.max(1, texto.length - cabem), cabem), y = (l + .5) * alt; x.fillStyle = '#8f8f88'; x.fillText(t, 0, y); let m; re.lastIndex = 0;
    while ((m = re.exec(t))) { const cor = m[1] ? '#5d5d58' : m[2] ? '#FF8A5F' : m[3] ? '#D2FF3A' : '#F1F1EC'; x.fillStyle = '#000'; x.fillRect(m.index * cw, y - alt / 2, m[0].length * cw, alt); x.fillStyle = cor; x.fillText(m[0], m.index * cw, y); if (!m[0].length) re.lastIndex++; }
  }
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.uniform1f(U.l, T);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);

  let W = 0, H = 0, D = 1, z = 0, giro = 0;
  return {
    /* cx e cy em pixels de tela, vel de 0 a uns 8, pico de 0 a 1 */
    desenha({ cx, cy, vel, pico, dz, rot, t }) {
      D = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(cv.clientWidth * D), h = Math.round(cv.clientHeight * D); if (!w || !h) return; if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; gl.viewport(0, 0, W, H); }
      z += dz * 5.2; giro += rot * .35; gl.uniform2f(U.res, W, H); gl.uniform2f(U.c, cx * D, H - cy * D); gl.uniform1f(U.z, z % 5); gl.uniform1f(U.vel, vel); gl.uniform1f(U.pico, Math.max(0, pico)); gl.uniform1f(U.giro, Math.sin(giro) * .22); gl.uniform1f(U.t, t / 1000 % 10); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    erroGl: () => gl.getError(),
  };
}
