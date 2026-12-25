/* Os seis ícones de areia de "O que eu sei": desenhados em 2D e inflados pela mesma função das letras do topo. */
import { inflar } from './areia.js';
const L = 900, C = L / 2, TAU = Math.PI * 2;
const folha = () => { const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; return x; };
const apaga = (x, f) => { x.globalCompositeOperation = 'destination-out'; f(); x.globalCompositeOperation = 'source-over'; };
const caixa = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
const bola = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const risco = (x, w, ...p) => { x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
const engrenagem = (x, cx, cy, r, dentes, furo, fase) => { x.beginPath(); for (let i = 0; i < dentes * 4; i++) { const a = (i + .5) / (dentes * 4) * TAU + fase, k = i % 4 < 2 ? r : r * .79; x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } x.closePath(); x.fill(); apaga(x, () => bola(x, cx, cy, furo)); };
const DESENHOS = [
  x => { // dados: três discos empilhados
    for (let i = 0; i < 3; i++) { const y = 215 + i * 190; x.beginPath(); x.ellipse(C, y, 270, 82, 0, Math.PI, 0); x.lineTo(C + 270, y + 105); x.ellipse(C, y + 105, 270, 82, 0, 0, Math.PI); x.closePath(); x.fill(); if (i) apaga(x, () => { x.lineWidth = 26; x.beginPath(); x.ellipse(C, y - 14, 284, 86, 0, 0, Math.PI); x.stroke(); }); }
    apaga(x, () => { [0, 1, 2].forEach(i => bola(x, C + 190, 330 + i * 190, 17)); });
  },
  x => { engrenagem(x, 350, 385, 265, 11, 96, 0); apaga(x, () => bola(x, 652, 655, 178)); engrenagem(x, 652, 655, 172, 8, 58, .2); },
  x => { // rede: três camadas ligadas
    const cam = [[170, [255, 450, 645]], [450, [150, 350, 550, 750]], [730, [330, 570]]], nos = cam.map(([a, ys]) => ys.map(b => [a, b]));
    nos.slice(1).forEach((dir, i) => nos[i].forEach(p => dir.forEach(q => risco(x, 15, p, q)))); apaga(x, () => nos.flat().forEach(([a, b]) => bola(x, a, b, 74))); nos.flat().forEach(([a, b]) => bola(x, a, b, 58));
  },
  x => { // janela com </>
    caixa(x, 90, 150, 720, 600, 60); apaga(x, () => { caixa(x, 134, 272, 632, 434, 30); [0, 1, 2].forEach(i => bola(x, 170 + i * 58, 212, 18)); });
    risco(x, 52, [335, 385], [235, 490], [335, 595]); risco(x, 52, [565, 385], [665, 490], [565, 595]); risco(x, 46, [492, 370], [408, 610]);
  },
  x => { // celular com cadeado
    caixa(x, 235, 70, 430, 760, 74); apaga(x, () => caixa(x, 277, 122, 346, 656, 34)); caixa(x, 395, 84, 110, 22, 11);
    caixa(x, 335, 430, 230, 190, 34); x.lineWidth = 40; x.beginPath(); x.arc(C, 420, 70, Math.PI, 0); x.moveTo(C - 70, 420); x.lineTo(C - 70, 450); x.moveTo(C + 70, 420); x.lineTo(C + 70, 450); x.stroke(); apaga(x, () => { bola(x, C, 512, 25); caixa(x, C - 10, 515, 20, 52, 8); });
  },
  x => { // servidores ligados à rede
    [0, 1, 2].forEach(i => { const y = 105 + i * 190; caixa(x, 120, y, 660, 158, 38); apaga(x, () => { bola(x, 200, y + 79, 24); bola(x, 272, y + 79, 24); caixa(x, 440, y + 64, 270, 30, 15); }); });
    caixa(x, C - 16, 660, 32, 110, 8); risco(x, 32, [250, 790], [650, 790]); bola(x, C, 790, 44);
  },
];
const prontas = [];
export const forma = i => { if (!prontas[i]) { const x = folha(); DESENHOS[i](x); prontas[i] = inflar(x, .16, 20); } return prontas[i]; };
