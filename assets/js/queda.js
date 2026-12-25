/* sudo rm -rf / : tudo que está na tela vira peça com peso, cai, pode ser arremessado, e o backup devolve cada coisa ao lugar.
   Mexe só no transform dos próprios elementos da página e guarda o estilo original de cada um para devolver igual. */

const MATTER = 'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js';
const PECA = '.c, .wm, .ch, img, video, canvas, button, input, .btn, .code, .term, .jg-tela, .jg-cx, .jg-con, .app, .tag, .pv-tb, .pv-sql, .pv-sw, .card, .browser, .stat, .skill, .bar-row, .mail, .soft-c, .sp-list li, .pv-l li, .logo, .avail, .nav-links a, .eyebrow, .mock-tag, .sp-used, .pv-k, .saber-placar, .hud, .hint, .phone, .tour-phone, .shot';
const GROSSA = PECA.replace('.wm, ', '') + ', p, li, h3, h4';
const CSS = `
.qd{position:fixed;inset:0;z-index:170;touch-action:none;user-select:none;-webkit-user-select:none;font-family:var(--f-mono);cursor:grab}.qd:active{cursor:grabbing}.fine .qd{cursor:none}
.qd-log{position:absolute;left:max(20px,env(safe-area-inset-left,0px));top:18px;margin:0;font-size:12.5px;line-height:1.65;color:var(--mute);white-space:pre;pointer-events:none;max-width:92vw;overflow:hidden;background:rgba(11,11,12,.86);border:1px solid var(--ink-3);border-radius:12px;padding:14px 18px}.qd-log b{color:var(--cream);font-weight:500}.qd-log i{color:var(--violet);font-style:normal}
.qd-m{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);text-align:center;width:min(92vw,900px);opacity:0;transition:opacity .5s;pointer-events:none}.qd.fala .qd-m{opacity:1}
.qd-m::before{content:"";position:absolute;inset:-26% -14%;z-index:-1;background:radial-gradient(closest-side,rgba(11,11,12,.96) 35%,rgba(11,11,12,.75) 65%,transparent)}
.qd-m strong{display:block;font-family:var(--f-display);font-weight:900;font-size:clamp(38px,7.4vw,104px);line-height:.92;letter-spacing:-.05em;color:var(--cream)}
.qd-m p{margin:18px 0 22px;color:var(--mute);font-family:var(--f-body);font-size:17px}
.qd-m button{pointer-events:auto;appearance:none;border:0;border-radius:999px;background:var(--violet);color:var(--ink);font-family:var(--f-body);font-weight:700;font-size:16px;padding:16px 28px;cursor:inherit}
.caindo:not(.volta) :is(.blob,#aura,.saber-ico,.hero-cv,.salto-cv){opacity:0!important;transition:opacity .8s}
.caindo .prova,.caindo .sp-list,.caindo .saber-tabs,.caindo .nav-links,.caindo .contact-bg{border-color:transparent!important;background:transparent!important;transition:none}
.caindo main,.caindo header,.caindo footer{pointer-events:none}
.qd-sem-nav .nav{transform:translateY(-110%)!important}`;

let ativa = false;
const dorme = ms => new Promise(r => setTimeout(r, ms));
const carregar = () => window.Matter ? Promise.resolve(window.Matter) : new Promise((ok, falha) => { const s = document.createElement('script'); s.src = MATTER; s.onload = () => ok(window.Matter); s.onerror = () => falha(new Error('sem o motor de física')); document.head.append(s); });

function colher(raiz, seletor, saida) {
  for (const el of raiz.children) {
    if (/^(SCRIPT|STYLE|BR|TEMPLATE|NOSCRIPT)$/.test(el.tagName) || el.matches('.sr, .salto-flash, .hero-grid, .contact-bg, .hero-cv, .salto-cv')) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .06) continue;
    const r = el.getBoundingClientRect();
    if (cs.display !== 'contents' && r.width && (r.bottom < 6 || r.top > innerHeight - 6 || r.right < 6 || r.left > innerWidth - 6)) continue;
    const letras = el.matches('.wm') && el.querySelector('.c'); // palavra dividida em letras: caem as letras
    const solto = [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim()); // texto direto, sem elemento próprio
    if (!letras && (solto || el.matches(seletor))) { if (r.width > 1 && r.height > 1) saida.push(el); } else colher(el, seletor, saida);
  }
  return saida;
}
function caixa(el) { // o tamanho do texto, não o da linha inteira
  const r = el.getBoundingClientRect(); if (!/^(P|LI|H3|H4|SPAN|A)$/.test(el.tagName) || el.matches('.sp-list li, .nav-links a')) return [r, r];
  const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect(); return [r, t.width > 1 && t.height > 1 ? t : r];
}
/* o que sobra de uma página quando o HTML volta antes do CSS */
function htmlCru() {
  const secs = [...document.querySelectorAll('main section')], sec = secs.find(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; }) || secs[0];
  const limpo = t => t.replace(/\s+/g, ' ').trim().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])), h = document.createElement('div'); let html = '';
  sec.querySelectorAll('h2, h3, h4, p, li, button, pre').forEach(e => { if (html.length > 6000 || !e.offsetParent || e.closest('li') !== (e.tagName === 'LI' ? e : null)) return; const t = limpo(e.innerText); if (!t) return; const g = e.tagName.toLowerCase(); html += g === 'li' ? `<li>${t}</li>` : g === 'button' ? `<button>${t}</button> ` : `<${g}>${t}</${g}>`; });
  h.attachShadow({ mode: 'open' }).innerHTML = `<style>:host{all:initial;position:fixed;inset:0;z-index:180;background:#fff;color:#000;display:block;overflow:hidden;padding:8px;box-sizing:border-box;font:16px "Times New Roman",Times,serif}pre{white-space:pre-wrap;max-height:9em;overflow:hidden}</style><h1>David Montanha.</h1><ul>${[...document.querySelectorAll('.nav-links a')].map(a => `<li><a href="#">${limpo(a.textContent).slice(0, 30)}</a></li>`).join('')}</ul>${html}`;
  return h;
}

export async function derrubar({ $, lenis, burst, say, RM }) {
  if (ativa) return; ativa = true;
  const root = document.documentElement, t0 = performance.now(); let M = null;
  if (!RM) try { M = await carregar(); } catch (e) { M = null; } // sem física, a tela só apaga e volta
  if (!$('#qd-css')) { const s = document.createElement('style'); s.id = 'qd-css'; s.textContent = CSS; document.head.append(s); }
  if (lenis) lenis.stop(); const rolagem = root.style.overflow; root.style.overflow = 'hidden'; if (document.pointerLockElement) document.exitPointerLock();

  const nav = $('#nav'); if (nav && nav.getBoundingClientRect().bottom < 6) root.classList.add('qd-sem-nav');
  const qd = document.createElement('div'); qd.className = 'qd'; qd.innerHTML = '<pre class="qd-log" aria-hidden="true"></pre><div class="qd-m" role="alertdialog" aria-label="Site apagado"><strong>Você apagou<br>o site.</strong><p>Pode arremessar os pedaços. O backup entra sozinho em <span>9</span> s.</p><button type="button">Restaurar o backup</button></div>';
  document.body.append(qd); const log = $('.qd-log', qd), linhas = [];
  const escreve = t => { linhas.push(t); if (linhas.length > 12) linhas.shift(); log.innerHTML = linhas.join('\n'); };
  escreve('<b>$ sudo rm -rf /</b>');

  /* ---------- colhe as peças ---------- */
  const inteiros = [...document.querySelectorAll('main h3, main h4')].filter(h => { const r = h.getBoundingClientRect(); return !h.children.length && r.width && r.bottom > 0 && r.top < innerHeight; }).map(h => {
    const t = h.textContent; h.setAttribute('aria-label', t); h.innerHTML = t.split(' ').map(w => `<span style="display:inline-block;white-space:nowrap">${[...w].map(c => `<span class="c">${c}</span>`).join('')}</span>`).join(' '); return [h, t]; });
  const raizes = [$('#nav'), $('main')].filter(Boolean); let els = []; raizes.forEach(r => colher(r, PECA, els));
  if (els.length > (innerWidth < 700 ? 130 : 240)) { els = []; raizes.forEach(r => colher(r, GROSSA, els)); }
  els = els.slice(0, 260);
  const soltos = new Map(), pecas = els.map(el => {
    const [r, t] = caixa(el), cs = getComputedStyle(el), base = cs.transform === 'none' ? '' : cs.transform;
    return { el, r, t, base, css: el.getAttribute('style'), cx: t.left + t.width / 2, cy: t.top + t.height / 2, inline: cs.display === 'inline', dx: 0, dy: 0, a: 0 };
  });
  for (const p of pecas) for (let n = p.el.parentElement; n && n !== document.body; n = n.parentElement) { if (soltos.has(n)) break; const o = getComputedStyle(n); soltos.set(n, n.getAttribute('style')); if (o.overflow !== 'visible' || o.clipPath !== 'none') { n.style.overflow = 'visible'; } }
  for (const p of pecas) { const s = p.el.style; if (p.inline) s.display = 'inline-block'; s.transition = 'none'; s.animation = 'none'; s.transformOrigin = `${p.cx - p.r.left}px ${p.cy - p.r.top}px`; s.position = getComputedStyle(p.el).position === 'static' ? 'relative' : s.position; s.zIndex = 60; }
  root.classList.add('caindo'); document.dispatchEvent(new CustomEvent('queda', { detail: true }));
  const poe = p => { p.el.style.transform = `translate(${p.dx.toFixed(1)}px,${p.dy.toFixed(1)}px) rotate(${p.a.toFixed(4)}rad) ${p.base}`; };

  /* ---------- queda ---------- */
  const arquivos = [...new Set(performance.getEntriesByType('resource').map(e => { try { return new URL(e.name).pathname.slice(1); } catch (x) { return ''; } }).filter(n => /\.\w{2,5}$/.test(n)))], nomes = ['index.html', 'assets/js/jogo.js', 'assets/sql/jogo.sql', ...arquivos];
  let motor = null, vivo = true, li = 0; const relogioLog = setInterval(() => { if (li < 34) escreve(`removido '${nomes[li++ % nomes.length].slice(-54)}'`); }, 62);
  if (M) {
    motor = M.Engine.create({ enableSleeping: false }); motor.gravity.y = 1.15; const W = innerWidth, H = innerHeight, fixo = { isStatic: true, friction: .8 };
    M.Composite.add(motor.world, [M.Bodies.rectangle(W / 2, H + 100, W * 3, 200, fixo), M.Bodies.rectangle(-100, H / 2 - 600, 200, H * 3 + 1200, fixo), M.Bodies.rectangle(W + 100, H / 2 - 600, 200, H * 3 + 1200, fixo)]);
    // de baixo para cima, como um prédio que perde a base
    const ordem = [...pecas].sort((a, b) => b.cy - a.cy + (Math.random() - .5) * 160);
    ordem.forEach((p, i) => { p.corpo = M.Bodies.rectangle(p.cx, p.cy, Math.max(4, p.t.width), Math.max(4, p.t.height), { restitution: .24, friction: .45, frictionAir: .007, density: .0012 }); p.solta = false; p.quando = 260 + i / ordem.length * 1500; });
    const mouse = M.Mouse.create(qd), mao = M.MouseConstraint.create(motor, { mouse, constraint: { stiffness: .18, damping: .1 } }); M.Composite.add(motor.world, mao); ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach(n => qd.removeEventListener(n, mouse.mousewheel));
    const ini = performance.now(); let antes = ini;
    const passo = t => {
      if (!vivo) return; const dt = Math.min(32, t - antes); antes = t;
      for (const p of pecas) if (!p.solta && t - ini > p.quando) { p.solta = true; M.Composite.add(motor.world, p.corpo); M.Body.setVelocity(p.corpo, { x: (Math.random() - .5) * 3, y: -Math.random() * 2.5 }); M.Body.setAngularVelocity(p.corpo, (Math.random() - .5) * .07); }
      for (let r = dt; r > .1; r -= 16.6) M.Engine.update(motor, Math.min(16.6, r));
      for (const p of pecas) if (p.solta) { p.dx = p.corpo.position.x - p.cx; p.dy = p.corpo.position.y - p.cy; p.a = p.corpo.angle; poe(p); }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  } else pecas.forEach(p => { p.el.style.opacity = 0; });

  /* ---------- a pessoa decide, ou o backup entra sozinho ---------- */
  await dorme(M ? 2500 : 900); clearInterval(relogioLog); qd.classList.add('fala'); const bt = $('button', qd), conta = $('.qd-m span', qd); bt.focus({ preventScroll: true });
  await new Promise(ok => { let s = 9; const c = setInterval(() => { conta.textContent = --s; if (s <= 0) { clearInterval(c); ok(); } }, 1000); bt.addEventListener('click', () => { clearInterval(c); ok(); }, { once: true }); });

  /* ---------- volta ---------- */
  const tv = performance.now(); qd.classList.remove('fala'); linhas.length = 0; escreve('<b>$ ./restaurar.sh ultimo-backup</b>'); await dorme(260); escreve('banco de dados   <i>ok</i>'); await dorme(220); escreve('index.html       <i>ok</i>');
  const cru = htmlCru(); document.body.append(cru); await dorme(RM ? 500 : 1150); cru.remove(); escreve('estilos          <i>ok</i>'); vivo = false;
  root.classList.add('volta'); document.dispatchEvent(new CustomEvent('queda', { detail: false }));
  if (M) {
    const de = pecas.map(p => { const v = Math.PI * 2; p.a = ((p.a % v) + v * 1.5) % v - v / 2; return [p.dx, p.dy, p.a]; }), dur = 1050, ini = performance.now(), facil = k => 1 - Math.pow(1 - k, 4);
    await new Promise(ok => { const volta = t => { let fim = true; pecas.forEach((p, i) => { const k = Math.max(0, Math.min(1, (t - ini - (i % 40) * 9) / dur)), q = 1 - facil(k); if (k < 1) fim = false; p.dx = de[i][0] * q; p.dy = de[i][1] * q; p.a = de[i][2] * q; poe(p); }); fim ? ok() : requestAnimationFrame(volta); }; requestAnimationFrame(volta); });
    M.Composite.clear(motor.world, false); M.Engine.clear(motor);
  }
  root.classList.remove('caindo', 'volta', 'qd-sem-nav');
  const devolve = (el, css) => css === null ? el.removeAttribute('style') : el.setAttribute('style', css);
  pecas.forEach(p => devolve(p.el, p.css)); soltos.forEach((css, el) => devolve(el, css));
  inteiros.forEach(([h, t]) => { h.textContent = t; h.removeAttribute('aria-label'); });
  qd.remove(); root.style.overflow = rolagem; if (lenis) lenis.start(); ativa = false;
  const seg = ((performance.now() - tv) / 1000).toFixed(1).replace('.', ','); burst(innerWidth / 2, innerHeight / 2, 60, 1.8); say(`No ar de novo em ${seg} s. Backup serve para isso.`);
  return { pecas: pecas.length, total: Math.round(performance.now() - t0) };
}
