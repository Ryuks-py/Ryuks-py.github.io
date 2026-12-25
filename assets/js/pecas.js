/* As peças de areia do palco. Cada função devolve um semeador: ele sorteia a casa de cada grão em volta da peça.
   Medida: 1 é meia altura da tela. O quarto número da normal é o grupo do grão (andar, projeto), que o palco pode puxar e acender. */
const R = Math.random;
const poe = (casa, norma, o, x, y, z, nx, ny, nz, g) => { casa[o] = x; casa[o + 1] = y; casa[o + 2] = z; casa[o + 3] = R(); norma[o] = nx * 120; norma[o + 1] = ny * 120; norma[o + 2] = nz * 120; norma[o + 3] = g; };
const acaso = (a, b, c, d) => { const v = Math.sin(a * 41.3 + b * 17.9 + c * 7.7 + d * 29.1) * 43758.5453; return v - Math.floor(v); };

/* ---------- prédio: cinco andares soltos em volta de um elevador. Grupo 1 é o andar de cima ---------- */
export const ANDARES = (k, f) => (-.76 + (4 - f) * .302 + .131) * k; // altura do meio de cada andar
export function predio(k = 1) {
  const L = .3 * k, AF = .262 * k, VAO = .04 * k, N = 5, base = -.76 * k, JAN = 6, topo = base + N * (AF + VAO);
  return { larg: L * 2.4, semear(casa, norma, total) {
    for (let n = 0; n < total; n++) {
      const o = n * 4, r = R();
      if (r < .8) { // andares
        const f = R() * N | 0, y0 = base + (N - 1 - f) * (AF + VAO), g = f + 1, q = R();
        if (q < .78) {
          const lado = R() * 4 | 0; let u, v; const porta = f === N - 1 && lado === 0;
          if (R() < .46) { if (R() < .56) { u = (R() * (JAN + 1) | 0) / JAN * 2 - 1 + (R() - .5) * .035; v = R(); } else { u = R() * 2 - 1; v = (R() * 3 | 0) / 2 + (R() - .5) * .05; } }
          else { let i, j, t = 0; do { i = R() * JAN | 0; j = R() * 2 | 0; } while (acaso(f, lado, i, j) < .36 && t++ < 5); u = (i + .13 + R() * .74) / JAN * 2 - 1; v = (j + .14 + R() * .72) / 2; }
          if (porta && Math.abs(u) < .3 && v < .82) { const p = R() < .5; u = p ? (R() < .5 ? -.32 : .32) : (R() - .5) * .64; v = p ? R() * .82 : .84; } // vão da entrada
          u = Math.max(-1, Math.min(1, u)); v = Math.max(0, Math.min(1, v));
          const [x, z, nx, nz] = lado === 0 ? [u * L, L, 0, 1] : lado === 1 ? [L, -u * L, 1, 0] : lado === 2 ? [-u * L, -L, 0, -1] : [-L, u * L, -1, 0];
          poe(casa, norma, o, x, y0 + v * AF, z, nx, .1, nz, g);
        } else { const cima = q < .93; poe(casa, norma, o, (R() * 2 - 1) * L, y0 + (cima ? AF : 0), (R() * 2 - 1) * L, 0, cima ? 1 : -1, 0, g); }
      } else if (r < .85) { // elevador
        const a = R() * 4 | 0, u = (R() * 2 - 1) * .07 * k, s = .07 * k; poe(casa, norma, o, a < 2 ? (a ? s : -s) : u, base + R() * (topo - base), a < 2 ? u : (a > 2 ? s : -s), a < 2 ? (a ? 1 : -1) : 0, 0, a < 2 ? 0 : (a > 2 ? 1 : -1), 0);
      } else if (r < .9) { // cobertura: mureta, caixa d'água e antena
        const q = R(); if (q < .5) { const u = (R() * 2 - 1) * L, s = R() < .5 ? L : -L, h = topo + R() * .035 * k; if (R() < .5) poe(casa, norma, o, u, h, s, 0, .3, Math.sign(s), 0); else poe(casa, norma, o, s, h, u, Math.sign(s), .3, 0, 0); }
        else if (q < .8) { const s = .07 * k, a = R() * 6.28; poe(casa, norma, o, -.13 * k + Math.cos(a) * s, topo + R() * .1 * k, -.1 * k + Math.sin(a) * s, Math.cos(a), .1, Math.sin(a), 0); }
        else poe(casa, norma, o, .15 * k + (R() - .5) * .008, topo + R() * .3 * k, .08 * k + (R() - .5) * .008, R() - .5, 0, 1, 0);
      } else { // praça: a malha do chão, mais rala longe do prédio
        const linha = (Math.round((R() + R() - 1) * 7) * .17) * k, u = (R() + R() - 1) * 1.25 * k, y = base - .012 * k; if (R() < .5) poe(casa, norma, o, linha, y, u, 0, 1, 0, 0); else poe(casa, norma, o, u, y, linha, 0, 1, 0, 0);
      }
    }
  } };
}

/* ---------- QR Code: placa clara de areia com furos. Dá para apontar a câmera ---------- */
export const GUTO = '1fd8617f/10474d41/17552c5d/1758575d/1745ec5d/1059fe41/1fd5557f/1f4100/af228ed/6a543a5/bdd8942/152cf4c6/155dfa60/e1c4baa/1d6fed43/113c8da1/ae68620/182f7a3/13e2348f/7268c22/155af1f7/130713/1fd4c95e/105e2917/174181fa/17553bdd/1746cf15/1051aa62/1fc8985a'.split('/').map(h => parseInt(h, 16));
export function qr(k = 1) {
  const N = GUTO.length, Q = 4, T = N + Q * 2, m = 2 * k / T, claras = [];
  const escuro = (i, j) => i >= 0 && j >= 0 && i < N && j < N && Math.floor(GUTO[j] / 2 ** (N - 1 - i)) % 2 === 1;
  for (let j = -Q; j < N + Q; j++) for (let i = -Q; i < N + Q; i++) if (!escuro(i, j)) claras.push([i + Q, j + Q]);
  return { larg: k, semear(casa, norma, total) {
    for (let n = 0; n < total; n++) {
      const o = n * 4, [i, j] = claras[R() * claras.length | 0], x = (i + .015 + R() * .97) * m - k, y = k - (j + .015 + R() * .97) * m, b = R();
      if (b < .06) { const l = R() * 4 | 0, u = (R() * 2 - 1) * k, s = l % 2 ? k : -k; poe(casa, norma, o, l < 2 ? s : u, l < 2 ? u : s, (R() - .5) * .09, l < 2 ? Math.sign(s) : 0, l < 2 ? 0 : Math.sign(s), .2, 0); }
      else poe(casa, norma, o, x, y, .045 + (R() - .5) * .006, (R() - .5) * .16, (R() - .5) * .16, 1, 0);
    }
  } };
}

/* ---------- celular: só a moldura, a tela de dentro é a imagem real do aplicativo ---------- */
export function celular(alto = 1.5, prop = .4615) {
  const h = alto / 2, w = h * prop, raio = w * .3, tubo = .02, reto = [2 * (w - raio), 2 * (h - raio)], arco = Math.PI / 2 * raio, volta = 2 * reto[0] + 2 * reto[1] + 4 * arco;
  const ponto = d => { // caminha pela borda arredondada: devolve posição e direção para fora
    const partes = [[reto[0], t => [-w + raio + t, h, 0, 1]], [arco, t => canto(w - raio, h - raio, Math.PI / 2 - t / raio)], [reto[1], t => [w, h - raio - t, 1, 0]], [arco, t => canto(w - raio, -h + raio, -t / raio)], [reto[0], t => [w - raio - t, -h, 0, -1]], [arco, t => canto(-w + raio, -h + raio, -Math.PI / 2 - t / raio)], [reto[1], t => [-w, -h + raio + t, -1, 0]], [arco, t => canto(-w + raio, h - raio, Math.PI - t / raio)]];
    for (const [c, f] of partes) { if (d < c) return f(d); d -= c; } return partes[0][1](0);
  }, canto = (cx, cy, a) => [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio, Math.cos(a), Math.sin(a)];
  return { larg: w * 1.6, semear(casa, norma, total) {
    for (let n = 0; n < total; n++) {
      const o = n * 4, r = R();
      if (r < .72) { const [x, y, nx, ny] = ponto(R() * volta), a = R() * 6.2832, f = tubo * (1 + (R() < .1 ? R() * .6 : 0)), fora = Math.cos(a); poe(casa, norma, o, x + nx * (tubo + fora * f), y + ny * (tubo + fora * f), Math.sin(a) * f * 2.4, nx * fora, ny * fora, Math.sin(a), 0); }
      else if (r < .76) { const y = h * (.32 + R() * .22); poe(casa, norma, o, w + tubo * 2.5 + R() * .008, y, (R() - .5) * .03, 1, 0, .3, 0); }
      else { // anéis de luz em volta: o app no centro
        const q = R() * 3 | 0, a = R() * 6.2832, d = h * (1.02 + q * .2) + (R() - .5) * .012; poe(casa, norma, o, Math.cos(a) * d, Math.sin(a) * d * .3 - h * .1, Math.sin(a) * d * .95, 0, 1, .2, 1); }
    }
  } };
}

/* ---------- cidade: um prédio por semana e por projeto, a altura é o número de commits ---------- */
export const RITMO = [
  ['Sistema BARZ', 643, '7:1 8:3 9:1 10:2 12:1 13:5 14:4 15:4 16:1 21:2 24:12 25:10 26:4 27:3 28:7 29:8 30:27 31:16 32:39 33:18 34:44 35:11 36:14 37:35 38:55 39:43 40:21 41:17 42:7 43:30 44:32 45:43 46:12 47:39 48:36 49:24 50:12'],
  ['Typpla RH', 143, '29:41 30:34 31:6 32:10 33:3 34:2 35:22 43:10 44:14 49:1'],
  ['TerceirizaCerto', 138, '45:41 46:55 47:18 48:11 49:13'],
  ['Guto (app e servidor)', 60, '39:40 40:19 41:1'],
  ['HEFESTO EPIs', 46, '41:19 42:21 46:1 50:5'],
  ['Portal do Funcionário', 41, '29:19 34:1 43:20 44:1'],
];
export function cidade(asp) {
  const estreita = asp < 1, ini = 6, fim = 50, larg = estreita ? asp * .84 : Math.min(1.5, asp * .92), dx = 2 * larg / (fim - ini + 1), lx = dx * .4, dz = estreita ? .13 : .17, lz = dz * .3, chao = -.5, alt = estreita ? .012 : .0165;
  const casas = []; let soma = 0; const pesos = [];
  RITMO.forEach(([, , t], p) => t.split(' ').forEach(s => { const [sem, c] = s.split(':').map(Number), h = Math.max(.012, c * alt); casas.push({ x: -larg + (sem - ini + .5) * dx, z: (2.5 - p) * dz, h, g: p + 1 }); soma += (lx + lz) * 4 * h + lx * lz * 10 + .004; pesos.push(soma); }));
  const sorteia = () => { const v = R() * soma; let a = 0, b = pesos.length - 1; while (a < b) { const m = a + b >> 1; if (pesos[m] < v) a = m + 1; else b = m; } return casas[a]; };
  return { larg, semear(casa, norma, total) {
    for (let n = 0; n < total; n++) {
      const o = n * 4;
      if (R() < .13) { // ruas
        const p = R() * 7 | 0; if (R() < .72) poe(casa, norma, o, (R() * 2 - 1) * larg * 1.04, chao, (3 - p) * dz, 0, 1, 0, 0); else poe(casa, norma, o, -larg + (R() * 11 | 0) * dx * 4.4, chao, (R() * 2 - 1) * dz * 3, 0, 1, 0, 0); continue; }
      const c = sorteia(), q = R(), teto = lx * lz * 10 / ((lx + lz) * 4 * c.h + lx * lz * 10), quina = R() < .3;
      if (q < teto) poe(casa, norma, o, c.x + (R() * 2 - 1) * lx, chao + c.h, c.z + (R() * 2 - 1) * lz, 0, 1, 0, c.g);
      else { const l = R() < lx / (lx + lz), s = R() < .5 ? 1 : -1, u = quina ? (R() < .5 ? 1 : -1) : R() * 2 - 1, y = chao + R() * c.h; if (l) poe(casa, norma, o, c.x + u * lx, y, c.z + s * lz, 0, .1, s, c.g); else poe(casa, norma, o, c.x + s * lx, y, c.z + u * lz, s, .1, 0, c.g); }
    }
  } };
}

/* ---------- as mesmas peças em traço, para quem está sem placa de vídeo ou pediu menos movimento ---------- */
const olho = (giro, tomba) => (x, y, z) => { const c = Math.cos(giro), s = Math.sin(giro), f = z * c - x * s; return [x * c + z * s, f * Math.sin(tomba) - y * Math.cos(tomba)]; };
const face = (v, pts, luz) => `<path d="M${pts.map(p => v(...p).map(n => +n.toFixed(4)).join(' ')).join('L')}Z" fill-opacity="${luz}"/>`;
const bloco = (v, x, y, z, lx, h, lz, lado) => face(v, [[x + lado * lx, y, z - lz], [x + lado * lx, y, z + lz], [x + lado * lx, y + h, z + lz], [x + lado * lx, y + h, z - lz]], .16) + face(v, [[x - lx, y, z + lz], [x + lx, y, z + lz], [x + lx, y + h, z + lz], [x - lx, y + h, z + lz]], .3) + face(v, [[x - lx, y + h, z - lz], [x + lx, y + h, z - lz], [x + lx, y + h, z + lz], [x - lx, y + h, z + lz]], .75);
export function desenhoPredio() {
  const L = .3, AF = .262, VAO = .04, v = olho(-.6, .2); let d = '';
  for (let f = 4; f >= 0; f--) { const y = -.76 + (4 - f) * (AF + VAO); let j = ''; // cada andar é um grupo: a cena acende o que está aberto
    for (let l = 0; l < 2; l++) for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { if (acaso(f, l, i, k) < .36) continue; const a = ((i + .16) / 6 * 2 - 1) * L, b = ((i + .84) / 6 * 2 - 1) * L, y0 = y + (k + .2) / 2 * AF, y1 = y + (k + .8) / 2 * AF, q = l ? [[a, y0, L], [b, y0, L], [b, y1, L], [a, y1, L]] : [[L, y0, -a], [L, y0, -b], [L, y1, -b], [L, y1, -a]]; j += face(v, q, l ? .7 : .42); }
    d += `<g>${bloco(v, 0, y, 0, L, AF, L, 1)}${j}</g>`; }
  return `<svg class="bz-pred" viewBox="-1 -1 2 2" aria-hidden="true">${d}</svg>`;
}
export function desenhoCidade() {
  const larg = 1.5, ini = 6, dx = 2 * larg / 45, lx = dx * .4, dz = .17, lz = dz * .3, v = olho(-.2, .46); let d = '', chao = '';
  for (let p = 0; p < 7; p++) chao += `M${v(-larg * 1.04, 0, (3 - p) * dz).join(' ')}L${v(larg * 1.04, 0, (3 - p) * dz).join(' ')}`;
  for (let i = 0; i < 11; i++) { const x = -larg + i * dx * 4.4; chao += `M${v(x, 0, -dz * 3).join(' ')}L${v(x, 0, dz * 3).join(' ')}`; }
  for (let p = 5; p >= 0; p--) d += `<g>${RITMO[p][2].split(' ').map(s => { const [sem, c] = s.split(':').map(Number); return bloco(v, -larg + (sem - ini + .5) * dx, 0, (2.5 - p) * dz, lx, Math.max(.012, c * .0165), lz, 1); }).join('')}</g>`;
  return `<svg class="rt-cid" viewBox="-1.66 -1.16 3.32 1.72" aria-hidden="true"><path class="rua" d="${chao}"/>${d}</svg>`;
}
