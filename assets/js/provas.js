/* Seis provas ao vivo, uma por frente. A ideia é a pessoa não precisar acreditar em mim: ela mesma testa.
   Dados e Back-end usam o PostgreSQL real que roda na aba (banco.js). A licença é conferida com Ed25519 de verdade.
   IA e Front-end repetem em JavaScript a regra do trecho mostrado, e a página diz isso. */
import { banco } from './banco.js';

const PLACAR_FIM = 'Você testou tudo. Agora me traga um problema de verdade.';

export function iniciarProvas({ $, $$, esc, burst, say, refazer, derrubar }) {
  /* ---------- placar ---------- */
  const feitas = new Set(), placar = $('#placar');
  function feita(i) {
    if (feitas.has(i)) return; feitas.add(i); $(`#st-${i}`).classList.add('feita'); $$('i', placar)[i].classList.add('on'); $('b', placar).textContent = feitas.size;
    const r = placar.getBoundingClientRect(); burst(r.left + 60, r.top, 18, 1);
    if (feitas.size === 6) { $('span', placar).innerHTML = `<a href="#contato">${PLACAR_FIM} ↓</a>`; setTimeout(() => say(PLACAR_FIM), 900); }
  }
  const acende = (i, ns = [], ruim) => $$(`#sp-${i} .cl`).forEach(l => { const on = ns.includes(+l.dataset.n); l.classList.toggle('hl', on && !ruim); l.classList.toggle('hl-e', on && !!ruim); });
  const diz = (el, html, tom) => { el.innerHTML = html; el.dataset.tom = tom || ''; refazer(); };
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  const reais = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  /* liga o PostgreSQL na primeira vez, contando para a pessoa o que está acontecendo */
  async function comBanco(el) {
    if (banco.situacao === 'ligado') return true;
    const sai = banco.ouvir(m => { if (m.evento === 'progresso') diz(el, m.etapa === 'baixando' ? `Baixando o PostgreSQL: ${Math.round(m.v * 100)}% de 5 MB` : 'Criando o banco dentro desta aba…'); });
    diz(el, 'Ligando o PostgreSQL…');
    try { await banco.ligar(); return true; } catch (e) { console.warn('banco:', e); diz(el, 'O PostgreSQL não ligou. Confira a internet e tente de novo.', 'ruim'); return false; } finally { sai(); }
  }

  /* ---------- 1. dados: injeção de SQL contra Row Level Security ---------- */
  {
    const q = $('#pv0-q'), sql = $('#pv0-sql'), res = $('#pv0-res'), r = $('#pv0-r'), rls = $('#pv0-rls'); let ataques = 0, ocupado = false;
    const mostra = () => { sql.innerHTML = `SELECT nome, cargo, salario FROM funcionario\nWHERE nome ILIKE '%<mark>${esc(q.value)}</mark>%' ORDER BY nome`; };
    q.addEventListener('input', mostra); mostra();
    async function buscar() {
      if (ocupado) return; ocupado = true; const texto = q.value, ataque = /['";]|--|\bselect\b/i.test(texto); let x;
      try {
        if (!await comBanco(r)) return;
        x = await banco.pedir('injecao', { texto, rls: rls.checked }, { limite: 5000 });
      } catch (e) { diz(r, e.travou ? 'Você travou o banco. Justo. Já subo outro: clique em Buscar.' : esc(e.message), 'ruim'); return; } finally { ocupado = false; }
      if (ataque) { ataques++; feita(0); }
      acende(0, rls.checked ? [5, 6] : []);
      if (x.erro) { res.hidden = true; diz(r, `<code>${esc(x.erro)}</code> O banco recusou. Ataque ${ataques}, nenhum vazamento.`, 'bom'); return; }
      const fora = x.linhas.filter(l => l.alheia).length; res.hidden = false;
      $('tbody', res).innerHTML = x.linhas.slice(0, 12).map(l => `<tr${l.alheia ? ' class="alheia"' : ''}>${l.v.map((c, k) => `<td>${esc(k === 2 && c !== '' && !isNaN(c) ? reais(c) : c)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="3">nenhuma linha</td></tr>';
      const n = x.linhas.length, tot = `${n} ${n === 1 ? 'linha' : 'linhas'}`;
      if (fora && !rls.checked) diz(r, `<b>${fora} ${fora === 1 ? 'pessoa' : 'pessoas'} de outra empresa na tela.</b> Sem a política, uma aspa basta. Ligue a Row Level Security e repita o mesmo ataque.`, 'ruim');
      else if (fora) diz(r, '<b>Você furou.</b> De verdade. Me chame e me conte como: essa conversa eu quero ter.', 'ruim');
      else if (ataque) diz(r, `<b>${tot}, nenhuma da empresa 7.</b> A injeção funcionou e o WHERE caiu, mas quem corta as linhas é o banco. Ataque ${ataques}, nenhum vazamento.`, 'bom');
      else diz(r, `${tot} em ${x.ms.toFixed(1).replace('.', ',')} ms, só da empresa 42. Isso foi uma busca comum. Agora tente um ataque.`);
    }
    $('#pv0-f').addEventListener('submit', e => { e.preventDefault(); buscar(); });
    $$('#sp-0 .pv-chips button').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.v; mostra(); buscar(); }));
    rls.addEventListener('change', () => { diz(r, rls.checked ? 'Política ligada de novo.' : 'Política desligada. Agora só o WHERE protege. Tente <code>\' OR 1=1 --</code>', rls.checked ? '' : 'ruim'); });
  }

  /* ---------- 2. back-end: transação cortada no meio ---------- */
  {
    const cv = $('#pv1-cv'), x = cv.getContext('2d'), bt = $('#pv1-b'), tx = $('#pv1-tx'), r = $('#pv1-r'), C = 50, L = 8; cv.width = C * 16; cv.height = L * 16;
    let n = 0, estado = 'nada', rodando = false;
    const pinta = () => { x.clearRect(0, 0, cv.width, cv.height); for (let i = 0; i < 400; i++) { x.fillStyle = i < n ? (estado === 'sujo' ? '#FF6B3D' : '#D2FF3A') : '#2A2A2E'; x.fillRect((i % C) * 16 + 2, (i / C | 0) * 16 + 2, 12, 12); } }; pinta();
    banco.ouvir(m => { if (m.evento !== 'lote' || !rodando) return; n = m.n; pinta(); diz(r, `${n} de 400 publicados…`); });
    bt.addEventListener('click', async () => {
      if (rodando) { banco.cair(); bt.disabled = true; return; }
      if (!await comBanco(r)) return;
      rodando = true; n = 0; estado = 'indo'; tx.disabled = true; bt.textContent = 'Derrubar a conexão'; bt.classList.add('perigo'); acende(1, tx.checked ? [5, 8, 9, 10, 11] : [8, 9, 10, 11]);
      let s; try { s = await banco.pedir('lote', { transacao: tx.checked }); } catch (e) { s = null; }
      rodando = false; bt.disabled = tx.disabled = false; bt.textContent = 'Publicar 400 contracheques'; bt.classList.remove('perigo'); if (!s) return;
      if (s.caiu) feita(1);
      if (!s.caiu) { n = 400; estado = 'ok'; pinta(); acende(1, [13]); diz(r, '<b>400 de 400, COMMIT.</b> Só agora o celular de cada um é avisado. Rode de novo e corte no meio.', 'bom'); return; }
      if (tx.checked) { acende(1, [5]); for (let k = n; k >= 0; k -= Math.max(6, n / 14 | 0)) { n = k; pinta(); await dorme(22); } n = 0; pinta(); diz(r, `<b>A conexão caiu no ${s.n}º. Gravados: ${s.gravados}.</b> O PostgreSQL desfez tudo sozinho. Ninguém recebeu pela metade, é só rodar de novo.`, 'bom'); }
      else { estado = 'sujo'; n = s.gravados; pinta(); acende(1, [8, 9, 10, 11], true); diz(r, `<b>${s.gravados} publicados, ${400 - s.gravados} não.</b> E ninguém sabe dizer quais. É isso que a transação evita.`, 'ruim'); }
    });
  }

  /* ---------- 3. IA: a pessoa é o modelo ---------- */
  {
    const CONSULTAS = { ferias_vencendo: { permissao: 'rh.ver_ferias', linhas: [['Carla Mendonça', '12/01/2027'], ['Diego Farias', '28/01/2027']] }, turnover: { permissao: 'rh.ver_indicadores', linhas: [['12 meses', '11,7%']] } };
    const PODE = { RH: ['rh.ver_ferias', 'rh.ver_indicadores'], Gestor: ['rh.ver_ferias'], 'Estagiário': [] };
    const q = $('#pv2-q'), res = $('#pv2-res'), r = $('#pv2-r'); let quem = 'RH', vez = 0;
    /* a mesma função do trecho acima, devolvendo também por quais linhas passou */
    function executar(args, usuario) {
      if (args === null || typeof args !== 'object' || !('consulta' in args)) return { passos: [7], quebra: "KeyError: 'consulta'" };
      const c = Object.hasOwn(CONSULTAS, args.consulta) ? CONSULTAS[args.consulta] : null;
      if (!c) return { passos: [7, 8, 9], saida: { erro: 'consulta desconhecida' } };
      if (!PODE[usuario].includes(c.permissao)) return { passos: [7, 8, 10, 11], saida: { erro: 'sem permissão para este dado' } };
      if (args.filtros && 'empresa' in args.filtros) return { passos: [7, 8, 10, 12], quebra: "TypeError: rodar() got multiple values for keyword argument 'empresa'" };
      return { passos: [7, 8, 10, 12], saida: { linhas: c.linhas }, ok: true };
    }
    async function pedir() {
      const v = ++vez; let a; try { a = JSON.parse(q.value); } catch (e) { res.textContent = 'json.decoder.JSONDecodeError'; diz(r, 'Isso nem é JSON. O pedido morre antes de chegar na função.', 'bom'); acende(2); return; }
      const x = executar(a, quem); res.textContent = '…';
      for (const p of x.passos) { if (v !== vez) return; acende(2, [p]); await dorme(230); }
      if (v !== vez) return; const fim = x.passos.at(-1); acende(2, [fim], !x.ok); res.textContent = x.quebra || JSON.stringify(x.saida); if (!x.ok) feita(2);
      diz(r, x.ok ? `Passou: a consulta está na lista e ${quem} tem a permissão. A empresa vem do login, nunca do modelo.` : x.quebra && /empresa/.test(x.quebra) ? '<b>Parou na linha 12.</b> A empresa já vem do login. Mandar outra quebra a chamada em vez de abrir a porta.' : `<b>Parou na linha ${fim}.</b> ${fim === 9 ? 'O modelo só escolhe consultas que eu escrevi. SQL livre não existe para ele.' : fim === 11 ? `${quem} não pode ver isso pela tela, então também não pode pela IA.` : 'Pedido malformado não vira consulta.'}`, x.ok ? '' : 'bom');
    }
    $('#pv2-f').addEventListener('submit', e => { e.preventDefault(); pedir(); });
    $$('#pv2-quem button').forEach(b => b.addEventListener('click', () => { quem = b.textContent; $$('#pv2-quem button').forEach(o => o.setAttribute('aria-pressed', o === b)); pedir(); }));
    $$('#sp-2 .pv-chips button').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.v; pedir(); }));
  }

  /* ---------- 4. front-end: atraso na digitação e texto que não vira código ---------- */
  {
    const GENTE = ['Ana Beatriz Lopes', 'Bruno Teixeira', 'Carla Mendonça', 'Diego Farias', 'Eduarda Pires', 'Fábio Nunes', 'Gabriela Rocha', 'Heitor Campos', 'Isabela Duarte', 'João Pedro Alves'];
    const q = $('#pv3-q'), lista = $('#pv3-l'), r = $('#pv3-r'), cv = $('#pv3-cv'), x = cv.getContext('2d'); let teclas = 0, pedidos = 0, espera = 0, fatos = [], vivo = false;
    const plano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    function responder(t) {
      const achou = GENTE.filter(g => plano(g).includes(plano(t))).slice(0, 4); lista.replaceChildren(...(achou.length ? achou : [`Ninguém encontrado para “${t}”`]).map(n => { const li = document.createElement('li'); li.textContent = n; return li; })); // textContent: o que a pessoa digita nunca vira HTML
      acende(3, [5, 9, 10, 11]); setTimeout(() => acende(3), 700);
      if (/[<>]/.test(t)) { feita(3); diz(r, '<b>Virou texto.</b> O navegador mostrou as letras e não executou nada, porque a tela trata o que você digita como texto e não como HTML.', 'bom'); }
      else { if (teclas > 7) feita(3); diz(r, `<b>${teclas}</b> teclas, <b>${pedidos}</b> ${pedidos === 1 ? 'ida' : 'idas'} ao servidor. Sem o atraso seriam ${teclas}.`, pedidos < teclas ? 'bom' : ''); }
    }
    q.addEventListener('input', () => {
      teclas++; fatos.push([performance.now(), 0]); acende(3, [4]); clearTimeout(espera); if (!vivo) { vivo = true; requestAnimationFrame(linha); }
      espera = setTimeout(() => { pedidos++; fatos.push([performance.now(), 1]); acende(3, [3]); const t = q.value; setTimeout(() => responder(t), 110); }, 300);
    });
    function linha(t) {
      const w = cv.clientWidth * 2, h = cv.clientHeight * 2; if (cv.width !== w) { cv.width = w; cv.height = h; } x.clearRect(0, 0, w, h); x.fillStyle = '#2A2A2E'; x.fillRect(0, h - 2, w, 2);
      fatos = fatos.filter(f => t - f[0] < 7000); for (const [q, tipo] of fatos) { const px = w - (t - q) / 7000 * w; x.fillStyle = tipo ? '#D2FF3A' : 'rgba(241,241,236,.55)'; if (tipo) x.fillRect(px - 9, 4, 18, h - 8); else x.fillRect(px - 1.5, h * .45, 3, h * .5); }
      if (fatos.length) requestAnimationFrame(linha); else vivo = false;
    }
    $$('#sp-3 .pv-chips button').forEach(b => b.addEventListener('click', () => { q.value = b.dataset.v; q.dispatchEvent(new Event('input')); }));
  }

  /* ---------- 5. mobile e segurança: licença Ed25519 ---------- */
  {
    const PAYLOAD = '{"cliente":"visitante","plano":"mensal","expira":"2036-12-31"}', PUBLICA = 'Vfw4W5hW6s+JrloGfQNp8qx8fav3VOUfXzkV0UdHwwc=', ASSINATURA = 'QdCcYkZGH9eI9YqJ0zKNZDaNlgcP2X2k/zLbdymu2nsd+yzG2e6Jhys1GrO5avkoEG8m88/8hpxL9bPEe1mSDQ==';
    const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)), q = $('#pv4-q'), cv = $('#pv4-cv'), x = cv.getContext('2d'), selo = $('#pv4-s'), r = $('#pv4-r');
    const certa = bytes(ASSINATURA); let atual = certa.slice(), tentativas = 0, conferir = null, vez = 0; const C = 64, L = 8, K = 14; cv.width = C * K; cv.height = L * K; q.value = PAYLOAD;
    async function verificador() {
      if (conferir) return conferir; const chave = bytes(PUBLICA);
      try { const k = await crypto.subtle.importKey('raw', chave, { name: 'Ed25519' }, false, ['verify']); conferir = (m, s) => crypto.subtle.verify({ name: 'Ed25519' }, k, s, m); }
      catch (e) { const ed = await import('https://cdn.jsdelivr.net/npm/@noble/ed25519@2.1.0/+esm'); conferir = (m, s) => ed.verifyAsync(s, m, chave).catch(() => false); } // navegador sem Ed25519 nativo
      return conferir;
    }
    const bit = i => atual[i >> 3] >> (7 - (i & 7)) & 1, bitCerto = i => certa[i >> 3] >> (7 - (i & 7)) & 1;
    const pinta = () => { x.clearRect(0, 0, cv.width, cv.height); for (let i = 0; i < 512; i++) { x.fillStyle = bit(i) !== bitCerto(i) ? '#FF6B3D' : bit(i) ? '#D2FF3A' : '#2A2A2E'; x.fillRect((i % C) * K + 1.5, (i / C | 0) * K + 1.5, K - 3, K - 3); } };
    async function verificar(mexeu) {
      const v = ++vez, f = await verificador().catch(() => null); if (!f) { diz(r, 'Este navegador não conseguiu carregar a conferência Ed25519.', 'ruim'); return; }
      const ok = await f(new TextEncoder().encode(q.value), atual); if (v !== vez) return; pinta(); if (mexeu && !ok) { tentativas++; feita(4); }
      selo.textContent = ok ? 'Licença válida · plano mensal' : 'Assinatura falsa · Plano.gratis'; selo.dataset.ok = ok; acende(4, ok ? [2, 3, 4, 5, 6, 7, 8] : [9, 10], !ok);
      diz(r, ok ? 'Conferida agora, no seu navegador. Tente mudar uma letra do plano ou um quadradinho.' : `<b>${tentativas} ${tentativas === 1 ? 'tentativa' : 'tentativas'}, nenhuma aceita.</b> Quem só tem a chave pública confere, mas não assina. Por isso não adianta mexer no aplicativo.`, ok ? '' : 'bom');
    }
    q.addEventListener('input', () => verificar(true));
    cv.addEventListener('click', e => { const b = cv.getBoundingClientRect(), i = Math.min(L - 1, (e.clientY - b.top) / b.height * L | 0) * C + Math.min(C - 1, (e.clientX - b.left) / b.width * C | 0); atual[i >> 3] ^= 1 << (7 - (i & 7)); verificar(true); });
    const faz = { vitalicio: () => { q.value = PAYLOAD.replace('mensal', 'vitalicio'); verificar(true); }, bit: () => { const i = Math.random() * 512 | 0; atual[i >> 3] ^= 1 << (7 - (i & 7)); verificar(true); }, volta: () => { q.value = PAYLOAD; atual = certa.slice(); verificar(false); } };
    $$('#sp-4 .pv-chips button').forEach(b => b.addEventListener('click', () => faz[b.dataset.a]()));
    pinta(); $('#st-4').addEventListener('click', () => verificar(false), { once: true });
  }

  /* ---------- 6. infra: derrubar o site ---------- */
  $('#pv5-b').addEventListener('click', () => { feita(5); derrubar(); });
  return { feita };
}
