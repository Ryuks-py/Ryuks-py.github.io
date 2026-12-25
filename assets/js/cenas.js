/* As cenas da página: cada seção fica presa na tela enquanto a rolagem troca os passos dela.
   A parte de texto funciona sozinha. A areia (palco) e o corredor entram por cima quando a placa de vídeo aguenta. */
import { criarAreia, letras, aliviar } from './areia.js';
import { predio, qr, celular, cidade, desenhoPredio, desenhoCidade, GUTO, ANDARES } from './pecas.js';

const FORCAR = /[?&]gpu=1/.test(location.search), SEM = /[?&]gpu=0/.test(location.search);
const prende = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mistura = (a, b, k) => a + (b - a) * k;

export function iniciarCenas({ $, $$, lenis, FINE, RM }) {
  const root = document.documentElement;
  $('#gt-qr').innerHTML = qrSvg();
  const traco = () => { if ($('.bz-pred')) return; $('#bz-feixe').insertAdjacentHTML('afterend', desenhoPredio()); $('#ritmo .rt-topo').insertAdjacentHTML('afterend', desenhoCidade()); };
  if (RM) { root.classList.add('sem-areia'); traco(); return null; }
  const secs = $$('.cena').map(el => ({ el, fix: $('.cena-fix', el), nome: el.dataset.cena, n: +el.dataset.passos, ps: $$('.ps', el), passo: -1, p: 0, alt: 0 }));
  const cel = () => innerWidth <= 860, baixa = () => innerHeight < 740, porId = {}; secs.forEach(s => porId[s.el.id] = s);
  const pt = { x: 0, y: 0 }; addEventListener('pointermove', e => { pt.x = e.clientX / innerWidth * 2 - 1; pt.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // as imagens de cada cena são baixadas e abertas antes de a pessoa chegar, uma por vez
  const perto = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; perto.unobserve(e.target); for (const im of $$('img', e.target)) { im.loading = 'eager'; await im.decode().catch(() => {}); } }), { rootMargin: '160% 0px' });
  secs.forEach(s => { if (s.el.id !== 'projetos') perto.observe(s.el); });

  /* ---------- passos: a rolagem dentro da seção vira um número ---------- */
  const ao = {}; // o que cada cena faz quando o passo muda
  const poePasso = (s, i) => { const antes = s.passo; s.passo = i; s.el.dataset.passo = i; s.ps.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('foi', k < i); }); if (ao[s.el.id]) ao[s.el.id](i, antes); if (palco) palco.passo(s); };
  function medir() {
    const vh = innerHeight;
    for (const s of secs) {
      const r = s.el.getBoundingClientRect(); s.topo = r.top; s.fim = r.bottom; s.vista = r.top < vh && r.bottom > 0;
      if (s.vista !== s.via) { s.via = s.vista; s.el.classList.toggle('vendo', s.vista); }
      if (!s.vista && s.passo >= 0) continue;
      s.p = prende(-r.top / Math.max(1, r.height - vh)); const v = s.p * (s.n - 1), i = s.el.id === 'projetos' ? prende(Math.floor(v + (v > s.n - 2 ? .2 : .42)), 0, s.n - 1) : Math.min(s.n - 1, Math.floor(s.p * s.n));
      if (i !== s.passo) poePasso(s, i);
      if (s.rola) s.rola(s.p);
    }
  }
  const irPara = (s, i) => { const r = s.el.getBoundingClientRect(), k = s.el.id === 'projetos' ? i / (s.n - 1) : (i + .35) / s.n, y = scrollY + r.top + (r.height - innerHeight) * k; if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else scrollTo({ top: y, behavior: 'smooth' }); };
  // quem navega por teclado cai no passo certo
  secs.forEach(s => s.fix.addEventListener('focusin', e => { const p = e.target.closest('.ps'), i = s.ps.indexOf(p); if (i >= 0 && i !== s.passo && e.target.matches(':focus-visible')) irPara(s, i); }));

  /* ---------- BARZ: o elevador ---------- */
  const bz = porId.sistemas, bzT = $('#bz-tela'), bzI = $$('img:not(.bz-cel)', bzT), bzA = $$('#bz-andares li'), feixe = $('#bz-feixe polygon');
  bzA.forEach((li, i) => $('button', li).addEventListener('click', () => irPara(bz, i + 1)));
  const troca = (lista, i, antes) => lista.forEach((im, k) => { im.classList.toggle('on', k === i); im.classList.toggle('foi', antes === undefined ? k < i : k === antes && k !== i); });
  let bzAntes; ao.sistemas = i => { bz.el.classList.toggle('aberta', i > 0); if (i > 0) { troca(bzI, i - 1, bzAntes); bzAntes = i - 1; } bzA.forEach((li, k) => li.classList.toggle('on', k === i - 1)); };

  /* ---------- raio-x: a tela se abre em camadas ---------- */
  const rx = porId.raio, rxP = $('#rx-pilha'), rxC = $$('.rx-c', rxP), rxL = $$('.rx-i', rx.el); let rxA = 0;
  ao.raio = i => { rx.el.classList.toggle('aberta', i > 0); rxC.forEach((c, k) => c.classList.toggle('on', k === i - 1)); rxL.forEach((l, k) => { l.classList.toggle('on', k === i - 1); l.classList.toggle('foi', k < i - 1); }); if (i > 0) $('.rx-leg', rx.el).style.setProperty('--v', i * 20 + '%'); };
  rx.rola = p => { const k = prende((p - 1 / 9) / (1 / 9)); rxA = k * k * (3 - 2 * k); rx.el.style.setProperty('--a', rxA.toFixed(4)); rxC[0].style.pointerEvents = rxA > .02 ? 'none' : ''; };

  /* ---------- Guto e ritmo ---------- */
  const gt = porId.guto, gtC = $('#gt-cel'), gtQ = $('#gt-qr'), gtI = $$('img', gtC);
  ao.guto = i => { gt.el.classList.toggle('tela', i > 0); if (i > 0) troca(gtI, i - 1); };
  ['pointerenter', 'pointerleave'].forEach(n => gtQ.addEventListener(n, () => root.classList.toggle('no-qr', n === 'pointerenter'))); // o cursor desenhado atrapalharia a leitura
  const rt = porId.ritmo, legenda = $$('#rt-leg li'); let foco = -1, mao = false;
  legenda.forEach((li, i) => { const b = $('button', li); ['pointerenter', 'focus'].forEach(n => b.addEventListener(n, () => { foco = i; mao = true; })); ['pointerleave', 'blur'].forEach(n => b.addEventListener(n, () => { mao = false; desde = performance.now(); foco = -1; })); b.addEventListener('click', () => { foco = i; mao = true; }); });

  let desde = 0;
  // contato: o limão sobe em círculo do pé da tela
  const ct = porId.contato, ctB = $('.contact-bg', ct.el); ct.rola = () => { const vh = innerHeight, k = prende((1 - ct.topo / vh) / .82); ctB.style.clipPath = k >= 1 ? 'none' : `circle(${Math.round(k * k * Math.hypot(innerWidth / 2, vh) * 1.08)}px at 50% ${Math.round(vh - ct.topo)}px)`; };

  /* ---------- corredor: só carrega quando chega perto ---------- */
  const hall = porId.projetos; let corredor = null;
  if (!SEM) new IntersectionObserver((es, ob) => { if (!es.some(e => e.isIntersecting)) return; ob.disconnect();
    import('./corredor.js').then(m => m.iniciarCorredor({ $, $$, sec: hall, cel, pt, FORCAR })).then(c => { corredor = c; if (corredor) hall.el.classList.add('com-gl'); else simplesHall(); }).catch(e => { console.warn('corredor:', e); hall.el.classList.remove('com-gl'); simplesHall(); });
  }, { rootMargin: '220% 0px' }).observe(hall.el); else simplesHall();
  function simplesHall() { $$('.hl-f', hall.el).forEach((box, b) => { const im = $$('img', box); let i = 0; if (im.length > 1) setInterval(() => { if (!hall.vista) return; im[i].style.opacity = 0; i = (i + 1) % im.length; im[i].style.opacity = 1; }, 2900 + b * 200); }); }

  /* ---------- o palco de areia ---------- */
  let palco = null;
  function montarPalco() {
    const cv = $('#palco'); if (!cv || SEM) return false;
    const topo = $('#areia')._areia, leve = !FINE || cel(), cap = leve ? 131072 : 524288;
    const S = criarAreia(cv, { fixo: true, n: leve ? 65536 : 262144, px: 1.55, poeira: .1, agita: .08, espalha: 1.4, raio: .17, vento: .36, forcar: FORCAR, aoVivo: regular, antesDoQuadro: quadro });
    if (!S) return false; cv._areia = S; if (topo && !topo.morto) S.n = prende(topo.n, 49152, cap);
    const n0 = S.n; let teto = cap, ultima = 0, cena = null, forma = '', vento = 1, vendaval = 0;
    const cofre = new Map(), peca = (nome, faz) => { const k = nome + '|' + S.asp.toFixed(3); if (!cofre.has(k)) cofre.set(k, faz()); return cofre.get(k); };
    addEventListener('resize', () => { cofre.clear(); clearTimeout(S.rt); S.rt = setTimeout(() => { if (cena) { forma = ''; vestir(cena); } }, 240); });
    cv.addEventListener('areia-caiu', () => { cv.classList.remove('on'); root.classList.remove('com-areia'); root.classList.add('sem-areia'); palco = null; simples(); });

    /* o que a areia é em cada passo, e onde ela fica. Medida: 1 = meia altura da tela */
    const kP = () => cel() ? .5 : 1, meio = el => { const r = el.getBoundingClientRect(), v = innerHeight / 2; return [(r.left + r.width / 2 - innerWidth / 2) / v, r.width / 2 / v]; };
    const CENAS = {
      predio: { forma: () => ['predio', () => predio(kP())], pose(i, a) { const c = cel(), aberto = i > 0;
        return { x: c ? (aberto ? a * .34 : 0) : aberto ? -a * .485 : a * .5, y: c ? .575 : .01, vira: aberto ? -.52 : .62, tomba: c ? .16 : .13, grupo: aberto ? i : -1, cor: aberto ? .05 : .3, apaga: .4, puxa: aberto ? (c ? .05 : .11) : 0, po: aberto ? .4 : .7 }; } },
      numeros: { forma: i => ['n' + i, () => letras([['80%', '40%', '5 DIAS'][i]], S.asp, cel() ? { larg: .92, alto: .3, centro: 0, prof: .07 } : { larg: .8, alto: .43, centro: 0, prof: .11 })], pose: () => ({ x: 0, y: cel() ? (baixa() ? -.01 : .08) : innerHeight < 760 ? -.1 : -.05, vira: 0, tomba: 0, grupo: -1, cor: .5, apaga: 1, puxa: 0, po: .55 }) },
      guto: { forma: i => i ? ['cel', () => celular(...medidaCel())] : ['qr', () => qr(medidaQr())], pose(i, a) { return { x: cel() ? 0 : a * .5, y: cel() ? (baixa() && !i ? .43 : .38) : 0, vira: 0, tomba: 0, grupo: -1, cor: i ? .55 : .06, apaga: 1, puxa: 0, quieto: i ? 0 : 1, po: i ? .5 : .03 }; } },
      cidade: { forma: () => ['cidade', () => cidade(S.asp)], pose(i, a) { const c = cel(); return { x: c ? -.09 : -a * .05, y: c ? (baixa() ? -.17 : -.1) : .035, vira: c ? .2 : -.2, tomba: c ? .42 : .46, grupo: i ? -1 : foco >= 0 ? foco + 1 : -1, cor: .35, apaga: .42, puxa: 0, escurece: i ? .55 : 0 }; } },
      contato: { forma: () => ['fim', () => letras(['VAMOS', 'CONSTRUIR?'], S.asp, cel() ? { larg: .9, justo: true, centro: 0, prof: .07 } : { larg: .86, alto: .72, centro: 0, prof: .12 })], pose: () => ({ x: 0, y: cel() ? .3 : .18, vira: 0, tomba: 0, grupo: -1, cor: 0, apaga: 1, puxa: 0, escuro: 1 }) },
    };
    const medidaCel = () => cel() ? [.98, .4615] : [1.52, .4615], medidaQr = () => cel() ? Math.min(baixa() ? .4 : .46, innerWidth / innerHeight * .86) : .66;
    const atual = { x: 0, y: 0, vira: 0, tomba: 0, puxa: 0, cor: .3, apaga: 1, brilho: 1 };
    const vestir = s => { const [nome, faz] = CENAS[s.nome].forma(s.passo); if (nome === forma) return; const primeira = !forma; forma = nome; const g = peca(nome, faz), n = S.n; S.alvo(g, primeira || S.cap !== cap ? cap : undefined); if (primeira) S.n = n; else if (nome[0] === 'n') S.explode(0, S.desl[1], .9, 1.6); };

    function quadro(S, dt) {
      const vh = innerHeight, a = S.asp, s = cena; if (!s) return;
      const r = s.fix.getBoundingClientRect(), sobe = (vh / 2 - (r.top + r.height / 2)) / (vh / 2), alvo = CENAS[s.nome].pose(Math.max(0, s.passo), a), k = 1 - Math.exp(-dt * 4.2);
      for (const c of ['x', 'y', 'vira', 'tomba', 'puxa', 'cor', 'apaga']) atual[c] = s.nova ? alvo[c] : mistura(atual[c], alvo[c], k);
      if (s.nova) { s.nova = false; S.mudar(atual.x, atual.y + sobe); } else S.desl = [atual.x, atual.y + sobe];
      S.vira = atual.vira + (s.nome === 'predio' ? pt.x * .12 : 0); S.tomba = atual.tomba; S.cor = atual.cor; S.apaga = atual.apaga; S.grupo = alvo.grupo; S.escuro = alvo.escuro || 0; S.mexe = alvo.quieto ? .12 : 1; S.calma = alvo.quieto ? .12 : 1; S.luz = alvo.quieto ? [atual.x * .2, .2, 2.2] : null; S.brilho = mistura(S.brilho, alvo.quieto ? .1 : .85, k); S.po = mistura(S.po, alvo.po === undefined ? 1 : alvo.po, k); S.tam = mistura(S.tam, alvo.quieto ? (cel() ? 1.9 : 1.45) : 1, k); S.agita = alvo.quieto ? .015 : .08; // o QR fica de frente e com luz igual, para a câmera ler
      const g = S.giro[0]; S.puxa = [Math.cos(g) * atual.puxa, 0, Math.sin(g) * atual.puxa];
      atual.brilho = mistura(atual.brilho, alvo.escurece ? 1 - alvo.escurece : 1, k); cv.style.filter = atual.brilho < .99 ? `brightness(${atual.brilho.toFixed(3)})` : '';
      // entra trazida pelo vento quando a seção anterior não tem areia, e vai embora do mesmo jeito
      const chega = s.antesSem ? prende((s.topo / vh - .12) / .62) : 0, vai = s.depoisSem ? prende((1 - s.fim / vh - .18) / .6) : 0; vento = Math.max(chega, vai, vendaval);
      S.solta = mistura(S.solta, vento, 1 - Math.exp(-dt * 9)); if (S.solta < .004) S.solta = 0;
      if (s === bz) barz(a, sobe); else if (s === gt) guto(a, sobe); else if (s === rt && !mao) { const t = (performance.now() - desde) / 1000 - 3.4, q = Math.floor(t / 1.5) % 9; foco = t < 0 || q > 5 ? -1 : q; } // sem ninguém na legenda, a cidade apresenta um projeto por vez
      if (s === rt) legenda.forEach((li, i) => li.classList.toggle('on', i === foco && !s.passo));
    }
    function barz(a, sobe) {
      const v = innerHeight / 2, k = kP(), i = bz.passo - 1; bzA.forEach((li, f) => { li.style.top = -(ANDARES(k, f) + atual.y) * v + 'px'; });
      bz.el.style.setProperty('--mx', FINE ? pt.x.toFixed(3) : 0); bz.el.style.setProperty('--my', FINE ? pt.y.toFixed(3) : 0); if (i < 0) return;
      const t = bzT.getBoundingClientRect(), f = bz.fix.getBoundingClientRect(), cx = innerWidth / 2 + (atual.x + atual.puxa) * v, y = v - (ANDARES(k, i) + atual.y) * v, h = .12 * k * v, x = cx + .32 * k * v;
      feixe.setAttribute('points', cel() ? `${cx - .3 * k * v},${y + h} ${cx + .3 * k * v},${y + h} ${t.right},${t.top - f.top} ${t.left},${t.top - f.top}` : `${x},${y - h} ${t.left - f.left + 6},${t.top - f.top + 8} ${t.left - f.left + 6},${t.bottom - f.top - 8} ${x},${y + h}`);
    }
    function guto(a) {
      const v = innerHeight / 2, X = innerWidth / 2 + atual.x * v, Y = v - atual.y * v, [h, p] = medidaCel(), q = medidaQr(), rad = z => z.toFixed(4) + 'rad';
      gtC.style.setProperty('--ch', h * v + 'px'); gtC.style.setProperty('--cw', h * p * v + 'px'); gtC.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%) rotateX(${rad(-S.giro[1])}) rotateY(${rad(S.giro[0])})`;
      gtQ.style.setProperty('--qr', q * 2 * v + 'px'); gtQ.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%)`;
    }
    // mais grãos quando sobra placa de vídeo, menos quando falta
    function regular(s) { const t = performance.now(); if (t - ultima < 900) return; if (!ultima) { ultima = t + 700; return; } ultima = t; const ms = s.msGpu, folga = s.qps > 56 && ms < 6, sufoco = s.qps < 42 || ms > 12;
      if (sufoco) { teto = s.n; aliviar(s); } else if (folga && !s.luz && s.n < teto * .98) s.n = Math.min(teto, Math.round(s.n * 1.6)); }

    secs.forEach((s, i) => { s.antesSem = !(secs[i - 1] && secs[i - 1].nome) || secs[i - 1].el.nextElementSibling !== s.el; s.depoisSem = i < secs.length - 1 && (!secs[i + 1].nome || s.el.nextElementSibling !== secs[i + 1].el); });
    function escolher() {
      const vh = innerHeight; let melhor = null, area = 0; for (const s of secs) if (s.nome && s.vista) { const v = Math.min(vh, s.fim) - Math.max(0, s.topo); if (v > area) { area = v; melhor = s; } }
      const vis = !!melhor && area > 2; if (vis !== S.visivel) { S.visivel = vis; cv.classList.toggle('on', vis); if (vis) S.acorda(); }
      if (vis && melhor !== cena) { desde = performance.now(); const vinha = cena && cena.vista; cena = melhor; cena.nova = true; if (!vinha) { S.solta = cena.antesSem && cena.topo > 0 || cena.depoisSem && cena.topo < 0 ? 1 : 0; } vestir(cena); }
    }
    document.addEventListener('queda', e => { vendaval = e.detail ? 1 : 0; });
    // as peças mais caras são desenhadas antes, em momento de folga
    const folga = window.requestIdleCallback || (f => setTimeout(f, 300)); const fila = [['n0', 0], ['n1', 1], ['n2', 2]].map(([n, i]) => () => peca(n, CENAS.numeros.forma(i)[1])); fila.push(() => peca('fim', CENAS.contato.forma()[1])); const adianta = () => { const f = fila.shift(); if (f) { f(); folga(adianta); } }; setTimeout(() => folga(adianta), 3500);
    palco = { S, escolher, passo(s) { if (s === cena) vestir(s); } };
    return true;
  }
  const comAreia = montarPalco(); root.classList.toggle('com-areia', comAreia); root.classList.toggle('sem-areia', !comAreia);
  function simples() { // sem placa: desenhos em traço e posições fixas para o que a areia moveria
    traco(); legenda.forEach((li, i) => { const b = $('button', li), g = $$('.rt-cid g'), poe = q => { g.forEach((e, k) => e.classList.toggle('on', q && k === 5 - i)); $('.rt-cid').classList.toggle('foco', q); }; ['pointerenter', 'focus'].forEach(n => b.addEventListener(n, () => poe(true))); ['pointerleave', 'blur'].forEach(n => b.addEventListener(n, () => poe(false))); });
    const fixa = () => { const v = innerHeight / 2, X = cel() ? innerWidth / 2 : innerWidth * .75, Y = cel() ? v * .62 : v, h = (cel() ? .98 : 1.52) * v; gtC.style.setProperty('--ch', h + 'px'); gtC.style.setProperty('--cw', h * .4615 + 'px'); gtC.style.transform = gtQ.style.transform = `translate(${X}px,${Y}px) translate(-50%,-50%)`; gtQ.style.setProperty('--qr', (cel() ? .8 : 1.2) * v + 'px'); bzA.forEach((li, f) => { li.style.top = -(ANDARES(cel() ? .5 : 1, f) + (cel() ? .575 : .01)) * v + 'px'; }); }; fixa(); addEventListener('resize', fixa);
  }
  if (!comAreia) simples();

  /* Na primeira visita o navegador monta cada efeito (sombra, recorte, degradê) na hora em que ele aparece, e para a tela por um instante.
     Uma cópia quase invisível das cenas adianta esse serviço enquanto a tela de carregamento ainda está no ar. */
  function aquecer() {
    const carga = $('#loader'); if (!carga || !carga.isConnected || !performance || performance.now() > 9000) return;
    const cx = document.createElement('div'); cx.setAttribute('aria-hidden', 'true'); cx.inert = true; cx.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100svh;z-index:999;pointer-events:none;opacity:.004;overflow:hidden;contain:strict;transform:scale(.4);transform-origin:0 0';
    for (const [id, passo, cls] of [['sistemas', 1, 'aberta'], ['raio', 3, 'aberta'], ['guto', 1, 'tela'], ['ritmo', 1, ''], ['contato', 0, '']]) {
      const c = document.getElementById(id).cloneNode(true); c.removeAttribute('id'); c.className += ' vendo ' + cls; c.dataset.passo = passo; c.style.cssText = 'position:absolute;inset:0;height:auto;--a:.6'; $$('canvas,video,source', c).forEach(e => e.remove()); $$('[id]', c).forEach(e => { if (!e.closest('svg')) e.removeAttribute('id'); });
      $$('img', c).forEach((im, i) => { im.removeAttribute('loading'); im.src = 'assets/img/guto-parcelas.webp'; if (i < 2) im.classList.add('on'); }); $$('.ps', c).forEach((p, i) => p.classList.toggle('on', i === passo)); $$('.rx-i', c).forEach((p, i) => p.classList.toggle('on', i === 2)); $$('.rx-c', c).forEach((p, i) => p.classList.toggle('on', i === 2)); const f = $('.bz-feixe polygon', c); if (f) f.setAttribute('points', '100,100 800,60 800,500 100,200'); const g = $('.contact-bg', c); if (g) g.style.clipPath = 'circle(420px at 50% 70%)'; cx.append(c);
    }
    document.body.append(cx); setTimeout(() => cx.remove(), 1100);
  }

  const limao = () => { const vh = innerHeight, f = hall.passo === hall.n - 1 && hall.topo < 60 && hall.fim > 60; root.classList.toggle('no-limao', f || ct.topo < 60); };
  let pedido = false; const passa = () => { pedido = false; medir(); limao(); if (palco) palco.escolher(); if (corredor) corredor.rola(); }, pede = () => { if (!pedido) { pedido = true; requestAnimationFrame(passa); } };
  addEventListener('scroll', pede, { passive: true }); addEventListener('resize', pede); passa(); if (comAreia) aquecer();
  return { secs, irPara, get palco() { return palco; }, get corredor() { return corredor; } };
}

/* o mesmo código em vetor, para quem não tem areia */
function qrSvg() { const n = GUTO.length, T = n + 8; let d = ''; GUTO.forEach((l, j) => { for (let i = 0; i < n; i++) if (Math.floor(l / 2 ** (n - 1 - i)) % 2) d += `M${i + 4} ${j + 4}h1v1h-1z`; }); return `<svg viewBox="0 0 ${T} ${T}" aria-hidden="true" shape-rendering="crispEdges"><path fill="#F1F1EC" d="M0 0h${T}v${T}H0z"/><path fill="#0B0B0C" d="${d}"/></svg>`; }
