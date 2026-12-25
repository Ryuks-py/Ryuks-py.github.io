/* Liga a areia ao topo da página e aos ícones de "O que eu sei", e regula a quantidade de grãos pela placa de vídeo de quem visita. */
import { criarAreia, letras, foto, aliviar } from './areia.js';
import { forma } from './formas.js';

const FORCAR = /[?&]gpu=1/.test(location.search); // para testar em máquina sem placa de vídeo
// no celular a areia fica no meio do espaço livre entre o menu e o texto, seja qual for a altura da tela
const meio = () => { if (innerWidth >= 820) return .16; const h = document.querySelector('.hero').getBoundingClientRect(), f = document.querySelector('.hero-foot').getBoundingClientRect(); return Math.min(.62, Math.max(.16, 1 - (62 + f.top - h.top) / h.height)); };
const nome = asp => letras(innerWidth < 700 ? ['FULL', 'STACK'] : ['FULL-STACK'], asp, { larg: innerWidth < 700 ? .88 : .86, centro: meio() });
const aoMudar = f => { let t, l = innerWidth; addEventListener('resize', () => { if (innerWidth === l) return; l = innerWidth; clearTimeout(t); t = setTimeout(f, 240); }); };

// quem pediu menos movimento vê a mesma areia, parada
export function topoParado({ $ }) { const cv = $('#areia'), pinta = () => foto(cv, nome(cv.clientWidth / cv.clientHeight), { n: 420000, giro: 0, tomba: 0, cam: 3.4 }); pinta(); aoMudar(pinta); }

export function iniciarTopo({ $, FINE, say }) {
  const cv = $('#areia'), hud = $('#hud'), hN = $('#hud-n'), hQ = $('#hud-q'), leve = !FINE || innerWidth < 900;
  let manual = false, teto = leve ? 262144 : 1048576, ultima = 0, mostrado = 0;
  const S = criarAreia(cv, { n: leve ? 98304 : 262144, chao: -.02, forcar: FORCAR, aoVivo: regular });
  if (!S) return null; cv._areia = S;
  const desenho = () => nome(S.asp);
  const inicio = S.n; S.alvo(desenho(), teto); S.n = inicio; hud.hidden = false;
  let rt, larguraAntes = innerWidth;
  addEventListener('resize', () => { if (innerWidth === larguraAntes && leve) return; larguraAntes = innerWidth; clearTimeout(rt); rt = setTimeout(() => S.alvo(desenho()), 220); });

  function regular(s) {
    const t = performance.now(), n = s.cheios;
    if (Math.abs(n - mostrado) > 1) { mostrado += (n - mostrado) * .16; if (Math.abs(n - mostrado) < 40) mostrado = n; hN.textContent = Math.round(mostrado).toLocaleString('pt-BR'); }
    if (t - ultima < 900) return; if (!ultima) { ultima = t + 900; return; } ultima = t; hQ.textContent = Math.round(s.qps);
    if (manual) return;
    const ms = s.msGpu, folga = s.qps > 56 && ms < 6, sufoco = s.qps < 42 || ms > 12;
    if (sufoco) { teto = s.n; aliviar(s, .6); } else if (folga && s.n < teto * .98) s.n = Math.min(teto, Math.round(s.n * 1.7));
  }
  const muda = k => {
    manual = true; const novo = Math.min(1 << 22, Math.max(1 << 14, 2 ** Math.round(Math.log2(S.n * k))));
    if (novo > S.cap) S.alvo(desenho(), novo); S.n = novo; if (novo === 1 << 22 && k > 1) say('4 milhões de grãos. Agora é exagero mesmo.');
  };
  $('#hud-mais').addEventListener('click', () => muda(2)); $('#hud-menos').addEventListener('click', () => muda(.5));
  return S;
}

export function iniciarIcones({ $, RM }) {
  let cv = $('#ico-cv'); const GR = innerWidth > 980 ? 212992 : 98304; if (!cv || !cv.clientHeight) return null;
  const S = RM ? null : criarAreia(cv, { n: GR, px: 1.35, poeira: .07, gira: .45, tomba: .2, cam: 4.3, raio: .24, espalha: 1.5, forcar: FORCAR });
  let atual = -1;
  if (!S) { const novo = cv.cloneNode(); cv.replaceWith(novo); cv = novo; aoMudar(() => foto(cv, forma(atual))); return { mostra(i) { if (i !== atual) foto(cv, forma(atual = i)); } }; } // o canvas que já tentou WebGL não aceita desenho em 2D
  return { mostra(i) { if (i === atual) return; const primeira = atual < 0; atual = i; S.alvo(forma(i), GR); if (!primeira) S.explode(0, 0, 2.2, 1.4); } };
}
