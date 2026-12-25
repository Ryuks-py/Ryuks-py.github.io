/* Porta de entrada do PostgreSQL: liga sob demanda, uma vez só, e reinicia se alguém conseguir travar o banco. */
const ouvintes = new Set(), pendentes = new Map();
let canal = null, ligando = null, seq = 0;
export const banco = {
  situacao: 'desligado', info: null,
  ouvir(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
  ligar() {
    if (!ligando) ligando = (async () => {
      mudar('ligando');
      try { canal = await abrirCanal(); banco.info = await banco.pedir('ligar', { base: document.baseURI }); mudar('ligado'); return banco.info; }
      catch (e) { ligando = null; fechar(); mudar('erro', { erro: e.message }); throw e; }
    })();
    return ligando;
  },
  /* limite: em quantos ms desistir. Consulta que trava o banco derruba o worker e sobe outro. */
  pedir(op, args, { limite } = {}) {
    return new Promise((ok, falha) => {
      if (!canal) return falha(new Error('banco desligado'));
      const id = ++seq; let relogio = null;
      if (limite) relogio = setTimeout(() => { if (!pendentes.has(id)) return; const e = new Error('travou'); e.travou = true; fechar(e); ligando = null; mudar('desligado'); }, limite);
      pendentes.set(id, { ok: v => { clearTimeout(relogio); ok(v); }, falha: e => { clearTimeout(relogio); falha(e); } });
      canal.enviar({ id, op, args });
    });
  },
  cair() { if (canal) canal.enviar({ op: 'cair' }); },
  /* derruba este banco e sobe outro do zero */
  religar() { fechar(); ligando = null; mudar('desligado'); return banco.ligar(); },
};
function mudar(situacao, extra = {}) { banco.situacao = situacao; avisar({ evento: 'situacao', situacao, ...extra }); }
function avisar(m) { ouvintes.forEach(f => f(m)); }
function fechar(motivo) { if (canal) canal.fechar(); canal = null; const e = motivo || new Error('banco desligado'); [...pendentes.values()].forEach(p => p.falha(e)); pendentes.clear(); }
function receber(m) {
  if (m.evento) return avisar(m);
  const p = pendentes.get(m.id); if (!p) return; pendentes.delete(m.id);
  if (m.falha) p.falha(new Error(m.falha)); else p.ok(m.r);
}
async function abrirCanal() {
  try {
    const w = new Worker(new URL('./banco.worker.js', import.meta.url), { type: 'module' });
    // espera o primeiro sinal: se o navegador recusar o worker, o erro chega antes
    await new Promise((ok, falha) => { w.onerror = e => { e.preventDefault(); falha(new Error(e.message || 'worker recusado')); }; w.onmessage = ok; w.postMessage({ id: 0, op: 'sinal' }); setTimeout(falha, 8000, new Error('worker não respondeu')); });
    w.onmessage = e => receber(e.data); w.onerror = e => fechar(new Error(e.message));
    return { enviar: m => w.postMessage(m), fechar: () => w.terminate() };
  } catch (e) {
    const { criarNucleo } = await import('./banco.nucleo.js'), n = criarNucleo(m => setTimeout(receber, 0, m));
    return { enviar: m => n.receber(m), fechar() {} };
  }
}
