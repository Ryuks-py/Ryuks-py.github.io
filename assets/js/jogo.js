/* O jogo em SQL, do lado de cá: lê teclado, mouse e toque, pede um quadro ao PostgreSQL e entrega para a tela.
   Toda a regra (mapa, andar, colisão, textura, luz e até a trilha no chão) está em assets/sql/jogo.sql. */
import { banco } from './banco.js';
import { criarTela } from './tela.js';

const ALTURAS = [172, 144, 120, 96];                    // o quadro encolhe sozinho em máquina lenta
const CORES = ['#C4C4BE', '#D2FF3A', '#FF6B3D', '#CDE8F5'];
const nf = n => Math.round(n).toLocaleString('pt-BR');
const dif = a => Math.atan2(Math.sin(a), Math.cos(a));   // diferença entre dois ângulos, pelo lado mais curto
const entre = (v, a, b) => Math.max(a, Math.min(b, v));

export function iniciarJogo({ $, $$, esc, burst, lenis, FINE, RM }) {
  const jg = $('#jg'), v = $('#jg-v'), mapa = $('#jg-mapa'), mx = mapa.getContext('2d');
  const capa = $('#jg-capa'), aviso = $('#jg-aviso'), log = $('#jg-log'), campo = $('#jg-in'), fim = $('#jg-fim'), cena = $('#jg-cena'), obj = $('#jg-obj'), seta = $('#jg-seta');
  const tela = criarTela($('#jg-cv'), { parado: RM });
  let ligado = false, fracao = 0, rodando = false, tam = FINE ? 0 : 1, est = null, pos = { x: 1.5, y: 3.5, ang: 0 }, rota = { alvo: null, caminho: [] }, aqui = -1;
  let quadros = 0, pixels = 0, inicio = 0, media = 12, lentos = 0, rapidos = 0, ultimoToque = 0, marca = 0, noSegundo = 0, passos = 0, batendo = 0, sumido = 0;
  let acabou = false, quebrado = false, solto = false, piloto = false, pilotou = false, espera = 0, trocando = false, pedindoRota = 0, docs = [];

  /* ---------- a imagem antes do banco: um quadro real, meio desfeito em areia ---------- */
  const img = new Image(); img.onload = () => { tela.capa(img); tela.monta(.68, .5); }; img.src = innerWidth / innerHeight > .95 ? 'assets/img/jogo-capa.png' : 'assets/img/jogo-capa-alta.png';

  /* ---------- controles ---------- */
  const tecla = new Set(), olhar = { d: 0 }, joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, vira = { id: null, x: 0 };
  const TECLAS = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 't', KeyS: 't', ArrowLeft: 'e', ArrowRight: 'd', KeyA: 'le', KeyD: 'ld', KeyQ: 'e', KeyE: 'd' };
  const mexeu = () => { ultimoToque = performance.now(); };
  const travado = () => document.pointerLockElement === v;
  // com o jogo na tela, o teclado é dele; em campo de texto ou fora da seção, não
  const meu = () => { const a = document.activeElement; return ligado && !acabou && !solto && fracao > .5 && (!a || a === document.body || (jg.contains(a) && !/^(INPUT|A)$/.test(a.tagName))); };
  const assumir = () => { mexeu(); if (piloto) pilotar(false); };
  const teclando = sim => document.documentElement.classList.toggle('teclando', sim); addEventListener('pointermove', e => { if (e.movementX || e.movementY) teclando(false); }, { passive: true });
  addEventListener('keydown', e => {
    if (!meu() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Digit|Numpad)[123]$/.test(e.code)) { e.preventDefault(); assumir(); trocar(+e.code.slice(-1)); return; }
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { assumir(); derrubarFrente(); } return; }
    if (e.code === 'KeyP') { e.preventDefault(); pilotar(!piloto); return; }
    if (e.key === 'Escape') { solto = true; tecla.clear(); mostrarPosse(); avisa('Teclado solto. Clique na imagem para voltar ao jogo.', 3200); return; }
    const k = TECLAS[e.code]; if (!k) return; e.preventDefault(); if (e.repeat && tecla.has(k)) return; tecla.add(k); assumir(); teclando(true);
  });
  addEventListener('keyup', e => { const k = TECLAS[e.code]; if (k) tecla.delete(k); });
  addEventListener('blur', () => tecla.clear());
  const mostrarPosse = () => document.documentElement.classList.toggle('no-jogo', ligado && !acabou && !solto && fracao > .5);
  v.addEventListener('pointerdown', e => {
    if (!ligado || acabou || e.target.closest('button, a')) return; solto = false; mostrarPosse(); v.focus({ preventScroll: true }); assumir();
    if (e.pointerType === 'mouse') { if (!travado() && v.requestPointerLock) { const p = v.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } vira.id = e.pointerId; vira.x = e.clientX; return; }
    const r = v.getBoundingClientRect(); v.setPointerCapture(e.pointerId);
    if (e.clientX - r.left < r.width * .5 && joy.id === null) { Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); const b = $('#jg-joy'); b.style.left = e.clientX - r.left + 'px'; b.style.top = e.clientY - r.top + 'px'; b.classList.add('on'); }
    else { vira.id = e.pointerId; vira.x = e.clientX; }
  });
  v.addEventListener('pointermove', e => {
    if (travado()) { olhar.d += entre(e.movementX, -160, 160) * .0032; if (e.movementX) assumir(); return; }
    if (e.pointerId === joy.id) { const dx = (e.clientX - joy.ox) / 46, dy = (e.clientY - joy.oy) / 46, m = Math.max(1, Math.hypot(dx, dy)); joy.x = dx / m; joy.y = dy / m; $('#jg-joy i').style.transform = `translate(${joy.x * 26}px,${joy.y * 26}px)`; mexeu(); }
    else if (e.pointerId === vira.id && (e.buttons || e.pointerType !== 'mouse')) { olhar.d += (e.clientX - vira.x) * .0075; vira.x = e.clientX; mexeu(); }
  });
  const larga = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('#jg-joy').classList.remove('on'); $('#jg-joy i').style.transform = ''; } if (e.pointerId === vira.id) vira.id = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => v.addEventListener(n, larga));
  v.addEventListener('wheel', e => { if (travado()) { e.preventDefault(); e.stopPropagation(); } }, { passive: false });
  document.addEventListener('pointerlockchange', () => { document.documentElement.classList.toggle('jogando', travado()); if (!travado()) tecla.clear(); });

  /* ---------- ligar ---------- */
  const nota = $('#jg-nota'), barra = $('#jg-barra i'), botoes = $$('#jg-ligar, #jg-ver');
  const textoNota = nota.textContent;
  banco.ouvir(m => {
    if (m.evento !== 'progresso' || ligado) return; barra.style.width = m.v * 100 + '%'; $('#jg-barra').hidden = false;
    if (capa.classList.contains('indo')) tela.monta(.68 + .26 * m.v, 1.4);
    nota.textContent = m.etapa === 'baixando' ? `baixando o PostgreSQL: ${Math.round(m.v * 100)}%` : m.etapa === 'iniciando' ? 'initdb: criando o banco nesta aba…' : 'construindo o prédio com INSERT…';
  });
  async function ligar(assistindo = false) {
    botoes.forEach(b => { b.disabled = true; }); capa.classList.add('indo'); nota.textContent = 'chamando o PostgreSQL…';
    const y = scrollY + jg.getBoundingClientRect().top; if (Math.abs(y - scrollY) > 4) { if (lenis) lenis.scrollTo(y, { duration: .9 }); else scrollTo({ top: y }); }
    try {
      await banco.ligar(); est = await banco.pedir('estado');
      ligado = true; solto = false; inicio = performance.now(); v.classList.add('on'); capa.classList.add('foi'); setTimeout(() => { capa.hidden = true; }, RM ? 0 : 700); tela.monta(1, 1.3); mostrarEstado(); mostrarPosse();
      escreve('a', `PostgreSQL ${banco.info.versao} ligado nesta aba em ${nf(banco.info.ms)} ms.\n`); mexeu(); v.focus({ preventScroll: true });
      pilotar(assistindo); if (!assistindo) avisa(FINE ? 'Setas ou WASD para andar. Siga a luz no chão.' : 'Polegar esquerdo anda, o direito olha. Siga a luz no chão.', 5200);
      laco();
    } catch (e) { console.warn('banco:', e); botoes.forEach(b => { b.disabled = false; }); capa.classList.remove('indo'); $('#jg-barra').hidden = true; tela.monta(.68); nota.textContent = 'O PostgreSQL não ligou. Confira a internet e clique de novo.'; }
  }
  $('#jg-ligar').addEventListener('click', () => ligar(false)); $('#jg-ver').addEventListener('click', () => ligar(true));

  /* ---------- a rota: em que ponto do caminho a pessoa está ---------- */
  function achar() { const x = Math.floor(pos.x), y = Math.floor(pos.y), c = rota.caminho; aqui = c.findIndex(p => p[0] === x && p[1] === y && p[2] === est.cracha); return aqui; }
  async function novaRota() { if (pedindoRota) return; pedindoRota = 1; const r = await banco.pedir('rota').catch(() => null); if (r) { rota = r; achar(); } setTimeout(() => { pedindoRota = 0; }, 180); }
  const troca = () => { for (let j = aqui + 1; j < rota.caminho.length; j++) if (rota.caminho[j][2] !== est.cracha) return j; return -1; }; // onde está a próxima troca de crachá
  // dá para trocar já? só se todo o trecho até o ponto da troca também existir livre para o crachá novo
  const cabe = t => { for (let j = Math.max(0, aqui); j < t; j++) if (!(rota.caminho[j][3] >> (rota.caminho[t][2] - 1) & 1)) return false; return true; };
  const dono = () => est && est.papel && est.papel !== 'jogador';

  /* ---------- piloto automático: o próprio banco mostra como se termina ---------- */
  function pilotar(liga) {
    piloto = liga; if (liga) { pilotou = true; tecla.clear(); if (travado()) document.exitPointerLock(); } espera = 0;
    $('#jg-piloto').setAttribute('aria-pressed', liga); v.classList.toggle('piloto', liga); if (ligado) avisa(liga ? 'Piloto automático. Qualquer tecla devolve o controle.' : 'Agora é com você. Siga a luz no chão.', 2600);
  }
  function rumo(dt) { // devolve giro, frente e lado para este quadro
    if (aqui < 0 || trocando) return [0, 0, 0];
    const c = rota.caminho, p = c[aqui + 1], t = troca(); if (!p) return [0, 0, 0];
    let j = aqui + 1; while (j + 1 < c.length && j - aqui < 3 && c[j + 1][2] === c[j][2]) j++;
    const d = dif(Math.atan2(c[j][1] + .5 - pos.y, c[j][0] + .5 - pos.x) - pos.ang), giro = entre(d * Math.min(1, dt * 4.4), -2.7 * dt, 2.7 * dt);
    if (t > 0 && (t - aqui === 1 || (t - aqui === 2 && cabe(t)))) { // chegou perto da parede: para, mostra o comando e troca
      if (Math.abs(d) < .35 || t - aqui === 1) espera += dt; if (espera > .85) { espera = 0; trocar(c[t][2]); } return [giro, 0, 0];
    } else espera = 0;
    const dx = p[0] + .5 - pos.x, dy = p[1] + .5 - pos.y, m = Math.hypot(dx, dy) || 1, passo = Math.min(m, 3 * dt * (Math.abs(d) > .9 ? .25 : 1)), a = pos.ang + giro, wx = dx / m * passo, wy = dy / m * passo;
    return [giro, wx * Math.cos(a) + wy * Math.sin(a), wy * Math.cos(a) - wx * Math.sin(a)];
  }

  /* ---------- laço: um SELECT, um quadro ---------- */
  const pode = () => ligado && fracao > .04 && !document.hidden && !acabou;
  const respiro = () => new Promise(r => { if (!piloto && performance.now() - ultimoToque > 12000) setTimeout(r, 90); else requestAnimationFrame(r); });
  const medida = () => { const a = v.clientWidth / Math.max(1, v.clientHeight), A = Math.min(ALTURAS[tam], Math.floor(Math.sqrt(66000 / a) / 2) * 2); return { L: Math.max(64, Math.round(A * a / 2) * 2), A, F: A * entre(a * .75, .75, 1.3333) }; };
  async function laco() {
    if (rodando) return; rodando = true; let antes = performance.now(), anterior = null;
    while (pode()) {
      const agora = performance.now(), dt = Math.min(.09, (agora - antes) / 1000); antes = agora;
      const tem = k => tecla.has(k) ? 1 : 0, corre = 3.2 * dt; let giro, frente, lado;
      if (piloto) [giro, frente, lado] = rumo(dt);
      else { giro = (tem('d') - tem('e')) * 2.3 * dt; frente = entre(tem('f') - tem('t') - joy.y, -1, 1) * corre; lado = entre(tem('ld') - tem('le') + joy.x, -1, 1) * corre * .85; }
      giro += olhar.d; olhar.d = 0;
      const t = aqui < 0 ? -1 : troca(), de = aqui < 0 ? 1 : aqui + 1, ate = t < 0 ? 999 : t - 1, x0 = pos.x, y0 = pos.y;
      let q; try { // o banco calcula o próximo quadro enquanto a página pinta o anterior
        const pedido = banco.pedir('quadro', { ...medida(), giro, frente, lado, t: (agora - inicio) / 1000, de, ate }, { limite: 9000 });
        if (anterior) pintar(anterior); [q] = await Promise.all([pedido, respiro()]);
      } catch (e) { anterior = null; await renascer(e); antes = performance.now(); continue; }
      if (q.erro) { anterior = null; telaDeErro(q.erro); await new Promise(r => setTimeout(r, 160)); continue; }
      if (quebrado) { quebrado = false; $('#jg-erro').hidden = true; tela.voltar(); }
      anterior = q; const andou = Math.hypot(q.x - x0, q.y - y0); passos += Math.min(andou, 1); pos = { x: q.x, y: q.y, ang: q.ang };
      if (achar() < 0 && !trocando) novaRota();
      if (q.pegos) pegou(q.pegos);
      if (q.naSaida && est) { if (est.documentos >= 3) { pintar(q); terminou(); break; } if (rota.alvo && !piloto) avisa(`Falta${est.documentos === 2 ? '' : 'm'} ${3 - est.documentos} para o COMMIT. A luz no chão leva até lá.`, 1600); }
      bater(!piloto && frente > corre * .5 && andou < corre * .25, dt); perdido(agora); regular(q.ms);
    }
    rodando = false;
  }
  function pintar(q) {
    tela.quadro(q.px, q.L, q.A); quadros++; pixels += q.letras; noSegundo++; orientar();
    const t = performance.now(); if (t - marca > 250) {
      $('#jg-n').textContent = nf(quadros); $('#jg-ms').textContent = media.toFixed(1).replace('.', ','); $('#jg-q').textContent = nf(noSegundo * 1000 / (t - marca)); $('#jg-px').textContent = nf(q.L * q.A);
      if (q.amostra) $('#jg-cru').textContent = q.amostra; marca = t; noSegundo = 0;
    }
  }
  function regular(ms) {
    media += (ms - media) * .08; if (media > 24) { if (++lentos > 14 && tam < ALTURAS.length - 1) { tam++; lentos = 0; media = 12; } } else lentos = 0;
    if (media < 6.5 && tam > 0) { if (++rapidos > 90) { tam--; rapidos = 0; } } else rapidos = 0;
  }
  async function renascer(e) {
    ligado = false; escreve('e', e.travou ? 'Você travou o banco. Justo.\n' : 'O banco caiu.\n'); escreve('m', 'subindo outro PostgreSQL…\n'); avisa('Banco travado. Subindo outro…', 6000);
    try { est = await banco.ligar(); docs = []; ligado = true; mostrarEstado(); escreve('m', `pronto de novo em ${nf(banco.info.ms)} ms. O mundo recomeçou do zero.\n`); }
    catch (x) { capa.hidden = false; capa.classList.remove('foi', 'indo'); v.classList.remove('on'); botoes.forEach(b => { b.disabled = false; }); nota.textContent = 'Não consegui religar. Tente de novo.'; }
  }

  /* ---------- o que fazer agora: sempre escrito na tela ---------- */
  let dito = '';
  function diga(titulo, sub, tecla) { const k = titulo + sub + tecla; if (k === dito) return; dito = k; $('#jg-ob').textContent = titulo; $('#jg-os').textContent = sub; obj.classList.toggle('aperte', !!tecla); seta.dataset.n = tecla || ''; $$('.jg-cr button').forEach(b => b.classList.toggle('chama', +b.dataset.e === tecla)); }
  function orientar() {
    desenharMapa(); if (!est) return;
    if (pos.x < 0 || pos.y < 0 || pos.x > 20 || pos.y > 14) return diga('Você saiu do prédio', 'ROLLBACK traz tudo de volta', 0);
    if (dono()) return diga('Superusuário enxerga tudo', 'as três empresas existem ao mesmo tempo. ROLLBACK desfaz', 0);
    const c = rota.caminho; if (aqui < 0 || !rota.alvo) { if (!c.length) diga('Sem caminho daqui', 'você mudou o prédio. ROLLBACK desfaz', 0); return; }
    const t = troca(), n = est.cracha;
    if (t > 0 && (t - aqui === 1 || (t - aqui <= 3 && cabe(t)))) {
      const e = c[t][2], p = c[t + 1], muro = p && est.paredes.some(w => w[0] === p[0] && w[1] === p[1]);
      diga(`${FINE ? 'Aperte' : 'Toque no'} ${e}`, muro ? `com o crachá ${e}, a parede da empresa ${n} deixa de existir` : `só o crachá ${e} enxerga o que vem agora`, e);
    } else {
      const a = rota.alvo; diga(a.tipo === 'crachá' ? `Pegue o crachá ${a.valor}` : a.tipo === 'commit' ? 'Saia pelo COMMIT' : `Pegue o documento ${a.empresa}`, 'siga a luz no chão', 0);
    }
    const j = Math.min(c.length - 1, aqui + 2), alvo = c[t > 0 ? Math.min(j, t) : j]; if (Math.hypot(alvo[0] + .5 - pos.x, alvo[1] + .5 - pos.y) > .3) seta.style.setProperty('--g', dif(Math.atan2(alvo[1] + .5 - pos.y, alvo[0] + .5 - pos.x) - pos.ang) + 'rad');
  }
  function bater(sim, dt) {
    if (!sim) { batendo = 0; return; } batendo += dt; if (batendo < .4) return; batendo = -2;
    const p = naFrente(); if (!p) return; const tem = est.crachas.length > 1;
    avisa(p[2] ? `Parede da empresa ${p[2]}. ${tem ? 'Troque de crachá e ela deixa de existir.' : 'Falta um crachá para passar daqui.'}` : 'Parede do prédio: existe para todo mundo. A luz no chão mostra a volta.', 2600);
  }
  function perdido(t) { if (piloto || t - ultimoToque < 14000 || t - sumido < 30000) return; sumido = t; avisa(FINE ? 'Parou? Aperte P e o banco joga por você.' : 'Parou? Toque em “piloto” e o banco joga por você.', 4200); }

  /* ---------- o que muda no mundo ---------- */
  async function pegou(itens) {
    est = await banco.pedir('estado').catch(() => est); rota = est.rota || rota; achar();
    [].concat(itens).forEach(i => {
      const cr = i.tipo === 'crachá', n = est.documentos; clarao(cr ? CORES[i.valor] : CORES[i.empresa_id]); if (!cr) docs.push(i.empresa_id);
      avisa(cr ? `Crachá ${i.valor} no bolso.` : n >= 3 ? 'Os 3 documentos estão com você. Agora, o COMMIT.' : `Documento ${n} de 3.`, 2600);
    });
    mostrarEstado(); const r = v.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * .56, 30, 1.3);
  }
  async function trocar(n) {
    if (!ligado || trocando) return; mexeu(); if (!est.crachas.includes(n)) { avisa(`O crachá ${n} ainda está no prédio. Siga a luz no chão.`, 2200); return; } if (est.cracha === n && !dono()) return;
    trocando = true; tela.estourar(); const r = await banco.pedir('cracha', { n }).catch(() => null); trocando = false; if (!r) return;
    est = r.estado; rota = est.rota || rota; achar(); mostrarEstado(); if (r.erro) { avisa(r.erro, 2600); return; }
    clarao(CORES[n]); escreve('p', `SET app.empresa_id = '${n}';\n`); legenda(`SET app.empresa_id = '${n}';`, CORES[n]);
  }
  function mostrarEstado() {
    if (!est) return; docs = docs.slice(0, est.documentos); while (docs.length < est.documentos) docs.push(1);
    $$('.jg-cr button').forEach(b => { const n = +b.dataset.e, tem = est.crachas.includes(n); b.setAttribute('aria-pressed', !dono() && est.cracha === n); b.disabled = !tem; b.title = tem ? `Usar o crachá ${n}` : 'Este crachá está no prédio'; });
    $$('#jg-docs i').forEach((s, i) => { s.classList.toggle('on', i < docs.length); s.style.setProperty('--c', CORES[docs[i] || 0]); }); $('#jg-lin').textContent = est.documentos;
    $('#jg-tx').hidden = !est.emTransacao; desenharMapa();
  }
  function desenharMapa() {
    if (!est) return; const k = 11, W = 20 * k, H = 14 * k, agora = performance.now(); if (mapa.width !== W * 2) { mapa.width = W * 2; mapa.height = H * 2; } mx.setTransform(2, 0, 0, 2, 0, 0); mx.clearRect(0, 0, W, H);
    for (const [x, y, e] of est.paredes) { mx.fillStyle = e ? CORES[e] : 'rgba(241,241,236,.3)'; mx.fillRect(x * k + .5, y * k + .5, k - 1, k - 1); }
    const c = rota.caminho; if (!dono()) for (let i = Math.max(0, aqui) + 1; i < c.length; i++) { const p = c[i], on = (agora / 90 - i) % 7 < 1.4; mx.fillStyle = CORES[p[2]]; mx.globalAlpha = on ? 1 : .5; const s = on ? 4 : 2.6; mx.fillRect((p[0] + .5) * k - s / 2, (p[1] + .5) * k - s / 2, s, s); } mx.globalAlpha = 1;
    for (const [x, y, e, tipo, valor] of est.objetos) { mx.fillStyle = tipo === 'commit' ? '#F1F1EC' : tipo === 'crachá' ? CORES[valor] : CORES[e] || '#fff'; mx.beginPath(); mx.arc(x * k, y * k, 3.6, 0, 6.3); mx.fill(); }
    if (c.length && !dono()) { const f = c[c.length - 1], r = 4 + (agora / 26 % 26) * .36; mx.strokeStyle = '#D2FF3A'; mx.globalAlpha = 1 - (agora / 26 % 26) / 26; mx.lineWidth = 1.5; mx.beginPath(); mx.arc((f[0] + .5) * k, (f[1] + .5) * k, r, 0, 6.3); mx.stroke(); mx.globalAlpha = 1; }
    mx.save(); mx.translate(pos.x * k, pos.y * k); mx.rotate(pos.ang); mx.fillStyle = '#fff'; mx.strokeStyle = '#0B0B0C'; mx.lineWidth = 2; mx.beginPath(); mx.moveTo(8, 0); mx.lineTo(-5.5, 5.5); mx.lineTo(-2.5, 0); mx.lineTo(-5.5, -5.5); mx.closePath(); mx.stroke(); mx.fill(); mx.restore();
  }
  let avT; function avisa(t, ms = 2200) { aviso.textContent = t; aviso.classList.add('on'); clearTimeout(avT); avT = setTimeout(() => aviso.classList.remove('on'), ms); }
  let ceT; function legenda(t, c) { cena.textContent = t; cena.style.color = c; cena.classList.remove('on'); void cena.offsetWidth; cena.classList.add('on'); clearTimeout(ceT); ceT = setTimeout(() => cena.classList.remove('on'), 1700); }
  function clarao(c) { const f = $('#jg-flash'); f.style.background = c; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function telaDeErro(msg) { const e = $('#jg-erro'); if (quebrado) return; quebrado = true; escreve('e', msg + '\n'); tela.cair(); $('b', e).textContent = msg; setTimeout(() => { if (quebrado) e.hidden = false; }, RM || tela.simples ? 0 : 1100); }
  function terminou() {
    acabou = true; v.classList.add('acabou'); mostrarPosse(); if (travado()) document.exitPointerLock(); const s = Math.round((performance.now() - inicio) / 1000);
    $('#jg-ft').textContent = est.emTransacao ? 'Você venceu mexendo no banco. Respeito.' : piloto ? 'O banco terminou sozinho. Agora é a sua vez.' : pilotou ? 'Você e o banco terminaram juntos.' : 'Você acabou de zerar um banco de dados.';
    $('#jg-res').innerHTML = `<b>${nf(quadros)}</b> SELECTs, <b>${nf(pixels)}</b> pixels calculados em SQL e <b>${nf(passos)}</b> passos em ${s >= 60 ? Math.floor(s / 60) + ' min ' : ''}${s % 60}\u00a0s.`;
    $('#jg-dnv span').textContent = piloto ? 'Agora eu jogo' : 'Jogar de novo'; fim.hidden = false; tela.monta(.42, .5); clarao('#F1F1EC');
    const r = v.getBoundingClientRect(); [0, 200, 420].forEach((t, i) => setTimeout(() => burst(r.left + r.width * (.25 + i * .25), r.top + r.height * .45, 50, 1.7), t)); $('#jg-dnv').focus({ preventScroll: true });
  }
  async function recomecar() {
    if (!ligado) return; let r = await banco.pedir('recomecar').catch(() => null);
    if (!r) { ligado = false; avisa('O estrago foi grande. Subindo outro PostgreSQL…', 5000); await banco.religar().catch(() => {}); r = { estado: await banco.pedir('estado').catch(() => null) }; if (!r.estado) return; ligado = true; }
    est = r.estado; rota = est.rota || rota; docs = []; fim.hidden = true; v.classList.remove('acabou'); acabou = quebrado = solto = pilotou = false; $('#jg-erro').hidden = true; quadros = pixels = passos = 0; pos = { x: 1.5, y: 3.5, ang: 0 }; achar(); inicio = performance.now();
    pilotar(false); mostrarEstado(); mostrarPosse(); tela.voltar(); avisa('Siga a luz no chão.', 3000); mexeu(); v.focus({ preventScroll: true }); laco();
  }
  $('#jg-dnv').addEventListener('click', recomecar);

  /* ---------- console: quem visita manda no mundo ---------- */
  function escreve(cls, t) { const s = document.createElement('span'); s.className = cls; s.textContent = t; log.append(s); while (log.childNodes.length > 60) log.firstChild.remove(); log.scrollTop = log.scrollHeight; }
  async function rodar(sql) {
    if (!ligado) { avisa('Ligue o PostgreSQL primeiro.'); if (!capa.hidden) botoes[0].focus(); return; }
    sql = sql.trim(); if (!sql) return; mexeu(); escreve('p', sql.replace(/;?$/, ';') + '\n'); const mudou = /\b(delete|insert|update|set|rollback|truncate)\b/i.test(sql); if (mudou) tela.estourar();
    let r; try { r = await banco.pedir('sql', { texto: sql }, { limite: 5000 }); } catch (e) { return; } // o laço percebe e sobe outro banco
    escreve(r.erro ? 'e' : 'm', (r.erro || r.saida) + '\n'); est = r.estado; rota = est.rota || rota; achar(); mostrarEstado();
    if (/must be owner|row-level security/.test(r.erro || '')) avisa('O banco disse não. É para isso que ele serve.', 2600);
    if (!r.erro && /reset\s+role/i.test(sql)) avisa('Superusuário: a política não vale mais. As três empresas aparecem juntas.', 4200);
    if (/^\s*rollback/i.test(sql) && !r.erro) clarao('#D2FF3A');
  }
  function naFrente() { // caminha pelo raio do centro da tela até bater em uma parede que este crachá enxerga
    const m = new Map((est ? est.paredes : []).map(p => [p[0] + ',' + p[1], p])); for (let d = .2; d < 20; d += .05) { const p = m.get(Math.floor(pos.x + Math.cos(pos.ang) * d) + ',' + Math.floor(pos.y + Math.sin(pos.ang) * d)); if (p) return p; } return null;
  }
  const derrubarFrente = () => { const p = naFrente(); if (p && !p[2] && !dono()) { avisa('Esta parede é do prédio. O seu crachá não tem permissão para apagar.', 2600); return; } if (p) rodar(`DELETE FROM parede WHERE x = ${p[0]} AND y = ${p[1]}`); };
  const erguer = () => { const x = Math.floor(pos.x + Math.cos(pos.ang) * 1.8), y = Math.floor(pos.y + Math.sin(pos.ang) * 1.8); rodar(`INSERT INTO parede VALUES (${x}, ${y}, ${est ? est.cracha : 1})`); };
  const passado = []; let pi = 0;
  $('#jg-form').addEventListener('submit', e => { e.preventDefault(); const t = campo.value; if (!t.trim()) return; passado.push(t); pi = passado.length; campo.value = ''; rodar(t); });
  campo.addEventListener('keydown', e => { if (e.key === 'ArrowUp' && pi > 0) { campo.value = passado[--pi]; e.preventDefault(); } else if (e.key === 'ArrowDown') { pi = Math.min(passado.length, pi + 1); campo.value = passado[pi] || ''; e.preventDefault(); } });
  const ACOES = { derrubar: derrubarFrente, erguer, recomecar, rollback: () => rodar('ROLLBACK'), plano: async () => { if (!ligado) return rodar('x'); const m = medida(); escreve('p', `EXPLAIN (ANALYZE) EXECUTE quadro(${m.L}, ${m.A}, …);\n`); const r = await banco.pedir('plano', m).catch(() => null); if (r) { escreve('m', r.linhas.join('\n') + '\n'); escreve('a', `${r.linhas.length} linhas de plano para desenhar um quadro.\n`); } } };
  $$('.jg-chips button, #jg-erro button').forEach(b => b.addEventListener('click', () => { if (!ligado) { rodar('x'); return; } if (b.dataset.sql) rodar(b.dataset.sql); else ACOES[b.dataset.a](); if (FINE && !acabou) v.focus({ preventScroll: true }); }));
  $$('.jg-cr button').forEach(b => b.addEventListener('click', () => { assumir(); trocar(+b.dataset.e); v.focus({ preventScroll: true }); }));
  $('#jg-piloto').addEventListener('click', () => { pilotar(!piloto); v.focus({ preventScroll: true }); });
  $('#jg-cheia').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else if (jg.requestFullscreen) jg.requestFullscreen().catch(() => {}); v.focus({ preventScroll: true }); });

  new IntersectionObserver(es => { fracao = es[es.length - 1].intersectionRatio; tela.visivel = fracao > 0; mostrarPosse(); if (fracao <= .5) tecla.clear(); if (pode()) laco(); else if (fracao < .05 && travado()) document.exitPointerLock(); }, { threshold: [0, .05, .3, .5, .55, .8] }).observe(v);
  document.addEventListener('visibilitychange', () => { if (pode()) laco(); });
  // para testes automáticos: só leitura, nenhum teste mexe no jogo por aqui
  v._jogo = { get est() { return est; }, get pos() { return pos; }, get rota() { return rota; }, get aqui() { return aqui; }, get tam() { return tam; }, get media() { return media; }, get piloto() { return piloto; }, get acabou() { return acabou; }, get quadros() { return quadros; }, tela };
}
