/* O PostgreSQL do site. Este arquivo roda dentro de um worker (banco.worker.js) ou, se o navegador
   não permitir, na própria página (banco.js cuida disso). Ele recebe pedidos por mensagem, um de cada vez,
   e conversa com um PostgreSQL 19 real compilado para WebAssembly (PGlite). */

const CDN = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/';
// tamanho dos arquivos já descompactados, para a barra de progresso
const ARQUIVOS = [['pglite.wasm', 9468638], ['pglite.data', 6339387], ['initdb.wasm', 300672]];

/* as letras que o SELECT devolve viram cor aqui: 4 famílias de 12 tons e o piso */
const PALETA = (() => {
  const p = new Uint32Array(128), cor = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  [[196, 196, 190], [210, 255, 58], [255, 107, 61], [205, 232, 245]].forEach((c, f) => {
    for (let t = 0; t < 12; t++) { const k = .03 + Math.pow(t / 11, 1.15) * .97; p[48 + f * 12 + t] = cor(c[0] * k, c[1] * k, c[2] * k); }
  });
  for (let t = 0; t < 12; t++) { const k = Math.pow(t / 11, 1.2); p[96 + t] = cor(11 + k * 110, 11 + k * 140, 12 + k * 30); }
  return p;
})();

export function criarNucleo(enviar) {
  let db = null, emTransacao = false, cair = false, dadosAlheios = [];

  /* ---------- ligar ---------- */
  async function baixar(nome, avisar) {
    const r = await fetch(CDN + nome); if (!r.ok) throw new Error(`não consegui baixar ${nome}`);
    if (!r.body) { const b = await r.arrayBuffer(); avisar(b.byteLength); return b; }
    const partes = [], leitor = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); n += value.length; avisar(value.length); }
    const tudo = new Uint8Array(n); let i = 0; for (const p of partes) { tudo.set(p, i); i += p.length; }
    return tudo.buffer;
  }
  async function ligar({ base }) {
    if (db) return estado();
    const total = ARQUIVOS.reduce((s, a) => s + a[1], 0); let lido = 0;
    const avisar = n => { lido += n; enviar({ evento: 'progresso', etapa: 'baixando', v: Math.min(1, lido / total) }); };
    const t0 = performance.now();
    const [{ PGlite }, wasm, dados, initdb, rh, jogo] = await Promise.all([
      import(/* webpackIgnore: true */ CDN + 'index.js'), ...ARQUIVOS.map(a => baixar(a[0], avisar)),
      ...['rh', 'jogo'].map(n => fetch(new URL(`assets/sql/${n}.sql`, base)).then(r => { if (!r.ok) throw new Error(`não achei ${n}.sql`); return r.text(); })),
    ]);
    enviar({ evento: 'progresso', etapa: 'iniciando', v: 1 });
    const [m1, m2] = await Promise.all([WebAssembly.compile(wasm), WebAssembly.compile(initdb)]);
    const novo = new PGlite({ pgliteWasmModule: m1, initdbWasmModule: m2, fsBundle: new Blob([dados]) });
    await novo.waitReady;
    enviar({ evento: 'progresso', etapa: 'montando', v: 1 });
    await novo.exec(rh); await novo.exec(jogo);
    // o mundo é pequeno e cabe na memória: índice sempre ganha de varredura
    await novo.exec('SET enable_seqscan = off; SET enable_mergejoin = off; SET plan_cache_mode = force_generic_plan; SET ROLE jogador');
    db = novo;
    dadosAlheios = (await privado(async () => (await db.query('SELECT nome FROM rh.funcionario WHERE empresa_id = 7')).rows)).map(r => r.nome);
    const versao = (await db.query('SHOW server_version')).rows[0].server_version;
    return { ...(await estado()), versao, ms: Math.round(performance.now() - t0) };
  }

  /* roda como dono do banco e devolve tudo como estava */
  async function privado(fn, guardar = false) {
    await db.exec(emTransacao ? 'SAVEPOINT privado' : 'BEGIN');
    try { await db.exec('SET LOCAL ROLE NONE'); const r = await fn(); await db.exec(guardar ? (emTransacao ? 'RESET ROLE; RELEASE privado' : 'COMMIT') : (emTransacao ? 'ROLLBACK TO privado; RELEASE privado' : 'ROLLBACK')); return r; }
    catch (e) { await db.exec(emTransacao ? 'ROLLBACK TO privado; RELEASE privado' : 'ROLLBACK'); throw e; }
  }

  async function estado() {
    const s = { emTransacao, cracha: 0, papel: '', documentos: 0, crachas: [1], paredes: [], objetos: [] };
    const tenta = async (sql, f) => { try { if (emTransacao) await db.exec('SAVEPOINT espia'); f((await db.query(sql)).rows); if (emTransacao) await db.exec('RELEASE espia'); } catch (e) { if (emTransacao) await db.exec('ROLLBACK TO espia'); } };
    await tenta("SELECT current_setting('app.empresa_id') AS e, current_user AS u", r => { s.cracha = +r[0].e; s.papel = r[0].u; });
    await tenta('SELECT documentos, crachas FROM mochila', r => { s.documentos = r[0].documentos; s.crachas = r[0].crachas; });
    await tenta('SELECT x, y, empresa_id AS e FROM parede', r => { s.paredes = r.map(p => [p.x, p.y, p.e]); });
    await tenta('SELECT x, y, empresa_id AS e, tipo, valor FROM objeto WHERE NOT pego', r => { s.objetos = r.map(o => [o.x, o.y, o.e, o.tipo, o.valor]); });
    s.rota = await rota(); return s;
  }

  /* ---------- jogo ---------- */
  /* o caminho até o próximo objetivo, casa por casa, com o crachá de cada trecho */
  async function rota() {
    const nada = { alvo: null, caminho: [] };
    try { if (emTransacao) await db.exec('SAVEPOINT rota'); const r = (await db.query('SELECT tracar() AS r')).rows[0].r; if (emTransacao) await db.exec('RELEASE rota'); return r && r.caminho ? r : nada; }
    catch (e) { if (emTransacao) await db.exec('ROLLBACK TO rota').catch(() => {}); return nada; } // sem a tabela de paredes não há caminho
  }
  async function quadro({ L, A, F, giro, frente, lado, t, de, ate }) {
    const t0 = performance.now(); let r;
    try { r = (await db.query(`EXECUTE quadro(${L | 0}, ${A | 0}, ${+giro}, ${+frente}, ${+lado}, ${+t}, ${+F}, ${de | 0}, ${ate | 0})`)).rows[0]; }
    catch (e) { if (emTransacao) await db.exec('ROLLBACK TO comando').catch(() => {}); return { erro: 'ERROR: ' + e.message }; }
    const ms = performance.now() - t0, px = new Uint32Array(L * A), s = r.tela || '';
    // o texto vem coluna por coluna
    for (let c = 0, i = 0; c < L; c++) for (let y = 0; y < A; y++, i++) px[y * L + c] = PALETA[s.charCodeAt(i) & 127];
    if (r.recortes) for (const tira of r.recortes.split('/')) {
      const a = tira.indexOf(','), b = tira.indexOf(',', a + 1), c = +tira.slice(0, a);
      for (let k = b + 1, y = +tira.slice(a + 1, b); k < tira.length; k++, y++) { const q = tira.charCodeAt(k); if (q !== 46 && y >= 0 && y < A) px[y * L + c] = PALETA[q & 127]; }
    }
    return { px: px.buffer, L, A, ms, x: r.x, y: r.y, ang: r.ang, n: r.quadros, pegos: r.pegos, naSaida: r.na_saida, letras: s.length, amostra: s.substr((L >> 1) * A + (A >> 2), 220) };
  }
  async function cracha({ n }) {
    const { crachas } = (await db.query('SELECT crachas FROM mochila')).rows[0];
    if (!crachas.includes(n)) return { erro: `Você ainda não tem o crachá da empresa ${n}.`, estado: await estado() };
    await db.exec(`SET app.empresa_id = '${n | 0}'`);
    // trocou bem onde existe uma parede da outra empresa: sai pela casa livre mais próxima, ninguém fica preso
    await db.exec(`UPDATE jogador AS j SET (x, y) = (
        SELECT cx + .5, cy + .5 FROM generate_series(1, 18) AS cx, generate_series(1, 12) AS cy
        WHERE NOT EXISTS (SELECT FROM parede AS p WHERE p.x = cx AND p.y = cy) ORDER BY (cx + .5 - j.x) ^ 2 + (cy + .5 - j.y) ^ 2 LIMIT 1)
      WHERE EXISTS (SELECT FROM parede AS p WHERE p.x = floor(j.x) AND p.y = floor(j.y))`);
    return { estado: await estado() };
  }
  const resumo = rs => rs.filter(Boolean).map(r => {
    if (!r.fields || !r.fields.length) return r.affectedRows !== undefined ? `ok, ${r.affectedRows} ${r.affectedRows === 1 ? 'linha' : 'linhas'}` : 'ok';
    const nomes = r.fields.map(f => f.name), linhas = r.rows.slice(0, 8).map(l => nomes.map(n => l[n] === null ? 'null' : typeof l[n] === 'object' ? JSON.stringify(l[n]) : String(l[n])).join(' | '));
    return [nomes.join(' | '), ...linhas, r.rows.length > 8 ? `… e mais ${r.rows.length - 8}` : `(${r.rows.length} ${r.rows.length === 1 ? 'linha' : 'linhas'})`].join('\n');
  }).join('\n');
  /* cada comando de quem visita abre uma transação e deixa aberta: ROLLBACK desfaz o mundo */
  async function sql({ texto }) {
    const fim = /^\s*(rollback|abort|commit|end)\s*;?\s*$/i.exec(texto);
    if (fim) {
      if (!emTransacao) return { saida: 'não há transação aberta', estado: await estado() };
      const volta = /rollback|abort/i.test(fim[1]); await db.exec(volta ? 'ROLLBACK' : 'COMMIT'); emTransacao = false;
      return { saida: volta ? 'ROLLBACK\ntudo como estava antes do primeiro comando' : 'COMMIT\nagora é para valer', estado: await estado() };
    }
    if (!emTransacao) { await db.exec('BEGIN'); emTransacao = true; }
    await db.exec('SAVEPOINT comando');
    let r;
    try { r = { saida: resumo(await db.exec(texto)) || 'ok' }; }
    catch (e) { r = { erro: 'ERROR: ' + e.message + (e.detail ? '\nDETAIL: ' + e.detail : '') }; try { await db.exec('ROLLBACK TO comando'); } catch (x) { emTransacao = false; } }
    try { await db.exec('SAVEPOINT comando'); } catch (e) { emTransacao = false; } // quem digitou COMMIT no meio já fechou
    return { ...r, estado: await estado() };
  }
  async function plano({ L, A, F }) {
    const r = await db.query(`EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, BUFFERS OFF) EXECUTE quadro(${L | 0}, ${A | 0}, 0, 0, 0, 0, ${+F}, 1, 9)`);
    return { linhas: r.rows.map(l => l['QUERY PLAN']) };
  }
  async function recomecar() {
    if (emTransacao) { await db.exec('ROLLBACK').catch(() => {}); emTransacao = false; }
    await db.exec(`RESET ROLE; SET search_path = jogo; SET app.empresa_id = '1';
      TRUNCATE parede; INSERT INTO parede SELECT x, y, strpos('#abc', c) - 1 FROM casa WHERE c IN ('#', 'a', 'b', 'c');
      ALTER TABLE objeto DISABLE TRIGGER guarda; UPDATE objeto SET pego = false; ALTER TABLE objeto ENABLE TRIGGER guarda;
      UPDATE mochila SET documentos = 0, crachas = '{1}';
      UPDATE jogador SET (x, y, ang, quadros) = (SELECT x + .5, y + .5, 0, 0 FROM casa WHERE c = 'P');
      SET ROLE jogador;`);
    return { estado: await estado() };
  }

  /* ---------- prova: injeção de SQL ---------- */
  async function injecao({ texto, rls }) {
    // de propósito: o texto de quem visita entra colado na consulta, sem tratamento nenhum
    const consulta = `SELECT nome, cargo, salario FROM funcionario WHERE nome ILIKE '%${texto}%' ORDER BY nome`;
    await db.exec(emTransacao ? 'SAVEPOINT prova' : 'BEGIN');
    try {
      await db.exec('SET LOCAL ROLE NONE');
      if (!rls) await db.exec('ALTER TABLE rh.funcionario DISABLE ROW LEVEL SECURITY');
      await db.exec("SET LOCAL search_path = rh; SET LOCAL app.empresa_id = '42'; SET LOCAL ROLE app_rh");
      const t0 = performance.now(), r = await db.query(consulta);
      const nomes = r.fields.map(f => f.name);
      const linhas = r.rows.map(l => { const v = nomes.map(n => l[n] === null ? '' : String(l[n])); return { v, alheia: dadosAlheios.some(d => v.some(x => x.includes(d))) }; });
      return { linhas, ms: performance.now() - t0 };
    } catch (e) { return { erro: 'ERROR: ' + e.message }; }
    finally { await db.exec(emTransacao ? 'ROLLBACK TO prova; RELEASE prova' : 'ROLLBACK').catch(() => {}); }
  }

  /* ---------- prova: transação ---------- */
  async function lote({ transacao }) {
    const espera = ms => new Promise(r => setTimeout(r, ms)), total = 400; cair = false;
    if (emTransacao) { await db.exec('ROLLBACK'); emTransacao = false; }
    await db.exec('RESET ROLE; UPDATE rh.contracheque SET publicado = false');
    if (transacao) await db.exec('BEGIN');
    let n = 0;
    while (n < total && !cair) {
      await db.exec(`UPDATE rh.contracheque SET publicado = true WHERE id = ${++n}`);
      if (n % 3 === 0) { enviar({ evento: 'lote', n }); await espera(28); }
    }
    // conexão caiu no meio: o servidor desfaz sozinho o que não chegou ao COMMIT
    if (transacao) await db.exec(cair ? 'ROLLBACK' : 'COMMIT');
    const gravados = (await db.query('SELECT count(*)::int AS n FROM rh.contracheque WHERE publicado')).rows[0].n;
    await db.exec('SET ROLE jogador');
    return { n, gravados, caiu: cair };
  }

  /* ---------- fila: um pedido por vez ---------- */
  const OPS = { ligar, estado, quadro, rota, cracha, sql, plano, recomecar, injecao, lote };
  let fila = Promise.resolve();
  return {
    receber({ id, op, args }) {
      if (op === 'cair') { cair = true; return; } // fura a fila de propósito
      fila = fila.then(async () => {
        try { const r = await OPS[op](args || {}); enviar({ id, r }, r && r.px ? [r.px] : []); }
        catch (e) { enviar({ id, falha: String(e && e.message || e) }); }
      });
    },
  };
}
