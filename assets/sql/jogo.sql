-- =====================================================================
--  Um jogo 3D em que cada quadro é um SELECT.
--
--  Este arquivo é o jogo inteiro: mapa, texturas, física, colisão e imagem.
--  Quem executa é um PostgreSQL 19 de verdade, compilado para WebAssembly
--  (PGlite), dentro da aba de quem visita. O JavaScript só lê o teclado e
--  pinta na tela o texto que o comando "quadro" devolve.
--
--  David Montanha · https://ryuks-py.github.io
-- =====================================================================

CREATE SCHEMA jogo;
SET search_path = jogo;

-- ---------------------------------------------------------------------
-- 1. O prédio
--    # é parede do prédio: todo mundo vê.
--    a, b e c são paredes de três empresas. Estão na mesma tabela.
--    P é a entrada, 2 e 3 são crachás, x, y e z são os documentos das
--    empresas 1, 2 e 3, e S é a saída.
-- ---------------------------------------------------------------------
CREATE TABLE planta (desenho text);
INSERT INTO planta VALUES ($$####################
#.....a.....b......#
#.....a.....b..a...#
#P..2.a..y..b.x...3#
#.....a.....b..a...#
#.....a.....b......#
#############aaaaaa#
#...a..........b...#
#...a..b..ccccc....#
#...a.....c...c.b..#
#S..a..b..c.z.c....#
#...a.....c...c.b..#
#...a..b..ccccc....#
####################$$);

CREATE VIEW casa AS
  SELECT x::int - 1 AS x, y::int - 1 AS y, c
  FROM planta,
       string_to_table(desenho, E'\n') WITH ORDINALITY AS l(linha, y),
       string_to_table(linha, NULL)    WITH ORDINALITY AS k(c, x);

CREATE TABLE parede (
  x int CHECK (x BETWEEN 0 AND 19),
  y int CHECK (y BETWEEN 0 AND 13),
  empresa_id int CHECK (empresa_id BETWEEN 0 AND 3),
  PRIMARY KEY (x, y, empresa_id)
);
INSERT INTO parede
  SELECT x, y, strpos('#abc', c) - 1 FROM casa WHERE c IN ('#', 'a', 'b', 'c');

CREATE TABLE objeto (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id int, tipo text, valor int,
  x float8, y float8, pego boolean NOT NULL DEFAULT false
);
INSERT INTO objeto (empresa_id, tipo, valor, x, y)
  SELECT CASE c WHEN 'x' THEN 1 WHEN 'y' THEN 2 WHEN 'z' THEN 3 ELSE 0 END,
         CASE WHEN c IN ('x', 'y', 'z') THEN 'documento' WHEN c = 'S' THEN 'commit' ELSE 'crachá' END,
         CASE WHEN c IN ('2', '3') THEN c::int END,
         x + .5, y + .5
  FROM casa WHERE c IN ('x', 'y', 'z', '2', '3', 'S') ORDER BY y, x;

CREATE UNLOGGED TABLE jogador (x float8, y float8, ang float8, quadros int DEFAULT 0) WITH (fillfactor = 20);
INSERT INTO jogador SELECT x + .5, y + .5, 0 FROM casa WHERE c = 'P';

CREATE TABLE mochila (documentos int DEFAULT 0, crachas int[] DEFAULT '{1}');
INSERT INTO mochila DEFAULT VALUES;

-- ---------------------------------------------------------------------
-- 2. A regra que faz as paredes sumirem
--    Nenhuma consulta do jogo filtra por empresa. Quem filtra é o banco.
-- ---------------------------------------------------------------------
ALTER TABLE parede ENABLE ROW LEVEL SECURITY;
ALTER TABLE objeto ENABLE ROW LEVEL SECURITY;

CREATE POLICY enxerga ON parede FOR SELECT
  USING (empresa_id IN (0, current_setting('app.empresa_id')::int));
CREATE POLICY mexe ON parede
  USING (empresa_id = current_setting('app.empresa_id')::int);
CREATE POLICY enxerga ON objeto
  USING (empresa_id IN (0, current_setting('app.empresa_id')::int));

-- ---------------------------------------------------------------------
-- 3. Texturas: 32 x 32 pixels em 12 tons, de a (escuro) até l (claro)
-- ---------------------------------------------------------------------
CREATE TABLE textura (id int PRIMARY KEY, nome text, desenho text);
INSERT INTO textura VALUES
(0, 'prédio', $$cccccccccccccccccccccccccccccccc
cccccccccccccccccccccccccccccccc
cfggggggggggggggcfgggggggggggggg
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cffifffffffffiffcffifffffffffiff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cccccccccccccccccccccccccccccccc
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
cccccccccccccccccccccccccccccccc
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cffifffffffffiffcffifffffffffiff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cfffffffffffffffcfffffffffffffff
cbbbbbbbbbbbbbbbcbbbbbbbbbbbbbbb
cbbbbbbbbbbbbbbbcbbbbbbbbbbbbbbb$$),
(1, 'arquivo', $$bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
biiiiiiiiiiiiiiibiiiiiiiiiiiiiii
bfffffffffffffffbfffffffffffffff
bfffffjjjjjfffffbfffffjjjjjfffff
bfffffffffffffffbfffffffffffffff
bffffkkkkkkkffffbffffkkkkkkkffff
bffffcccccccffffbffffcccccccffff
bfffffffffffffffbfffffffffffffff
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
biiiiiiiiiibbbbbbbbbbiiiiiiiiiii
bffffffffffbllllllllbfffffffffff
bfffffjjjjjbllllllllbfjjjjjfffff
bffffffffffbllllllllbfffffffffff
bffffkkkkkkblllaalllbkkkkkkkffff
bffffccccccbllaaalllbcccccccffff
bffffffffffblllaalllbfffffffffff
bbbbbbbbbbbblllaalllbbbbbbbbbbbb
biiiiiiiiiiblllaalllbiiiiiiiiiii
bffffffffffblllaalllbfffffffffff
bfffffjjjjjbllaaaallbfjjjjjfffff
bffffffffffbllllllllbfffffffffff
bffffkkkkkkbllllllllbkkkkkkkffff
bffffccccccbbbbbbbbbbcccccccffff
bfffffffffffffffbfffffffffffffff
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
biiiiiiiiiiiiiiibiiiiiiiiiiiiiii
bfffffffffffffffbfffffffffffffff
bfffffjjjjjfffffbfffffjjjjjfffff
bfffffffffffffffbfffffffffffffff
bffffkkkkkkkffffbffffkkkkkkkffff
bffffcccccccffffbffffcccccccffff
bfffffffffffffffbfffffffffffffff$$),
(2, 'contêiner', $$iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii
iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii
iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
dfhhfdccdfhhfdccdfhhfdccdfhhfdcc
dfhhfdccdfhhfdccdfhhfdccdfhhfdcc
dfhhfdccdbbbbbbbbbbbbbbcdfhhfdcc
dfhhfdccdbllllllllllllbcdfhhfdcc
dfhhfdccdbllllllllllllbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllllllllaallbcdfhhfdcc
dfhhfdccdbllllllllaallbcdfhhfdcc
dfhhfdccdbllllllllaallbcdfhhfdcc
dfhhfdccdbllllllllaallbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllaallllllllbcdfhhfdcc
dfhhfdccdbllaallllllllbcdfhhfdcc
dfhhfdccdbllaallllllllbcdfhhfdcc
dfhhfdccdbllaallllllllbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllaaaaaaaallbcdfhhfdcc
dfhhfdccdbllllllllllllbcdfhhfdcc
dfhhfdccdbllllllllllllbcdfhhfdcc
dfhhfdccdbbbbbbbbbbbbbbcdfhhfdcc
dfhhfdccdfhhfdccdfhhfdccdfhhfdcc
dfhhfdccdfhhfdccdfhhfdccdfhhfdcc
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
gggggggggggggggggggggggggggggggg
gggggggggggggggggggggggggggggggg
gggggggggggggggggggggggggggggggg$$),
(3, 'servidor', $$bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhb
bflflfffcfcfcfcfcfcfcfcfcfcfcffb
bffffffffffffffffffffffffffffffb
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhb
bflflfffcfcfcfcfcfcfcfcfcfcfcffb
bffffffffffffffffffffffffffffffb
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bhhhhhhhhhhhhbbbbbbbbbbbbbbhhhhb
bflfdfffcfcfcbkkkkkkkkkkkkbfcffb
bffffffffffffbkkkkkkkkkkkkbffffb
bbbbbbbbbbbbbbkkkkaaaakkkkbbbbbb
bhhhhhhhhhhhhbkkkkkkkakkkkbhhhhb
bflflfffcfcfcbkkkkkkkakkkkbfcffb
bffffffffffffbkkkkkaaakkkkbffffb
bbbbbbbbbbbbbbkkkkkkkakkkkbbbbbb
bhhhhhhhhhhhhbkkkkkkkakkkkbhhhhb
bflfdfffcfcfcbkkkkaaaakkkkbfcffb
bffffffffffffbkkkkkkkkkkkkbffffb
bbbbbbbbbbbbbbkkkkkkkkkkkkbbbbbb
bhhhhhhhhhhhhbkkkkkkkkkkkkbhhhhb
bflfdfffcfcfcbbbbbbbbbbbbbbfcffb
bffffffffffffffffffffffffffffffb
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhb
bflflfffcfcfcfcfcfcfcfcfcfcfcffb
bffffffffffffffffffffffffffffffb
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
bhhhhhhhhhhhhhhhhhhhhhhhhhhhhhhb
bflfdfffcfcfcfcfcfcfcfcfcfcfcffb
bffffffffffffffffffffffffffffffb$$),
(4, 'documento', $$................................
................................
................................
.......bbbbbbbbbbbbb............
.......blllllllllllhb...........
.......blllllllllllhhb..........
.......blllllllllllhhhb.........
.......blleeeeeeellhhhhb........
.......blllllllllllhhhhhb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......blleeeeeeeeeeeellb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......blleeeeeeeeeeeellb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......blleeeeeeeeelllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......blleeeeeeeeeeeellb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......blleeeeeellllllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......bbbbbbbbbbbbbbbbbb.......
................................
................................
................................$$),
(5, 'crachá 2', $$..............gggg..............
..............gggg..............
..............gggg..............
..............gggg..............
.......bbbbbbbbbbbbbbbbbb.......
.......bllllllllllllllllb.......
.......bllllllbbbbllllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllbbbbbbbjjjb.......
.......bjjjbllbbbbbbbjjjb.......
.......bjjjbllbbbbbbbjjjb.......
.......bjjjbllbbbbbbbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bbbbbbbbbbbbbbbbbb.......
................................
................................$$),
(6, 'crachá 3', $$..............gggg..............
..............gggg..............
..............gggg..............
..............gggg..............
.......bbbbbbbbbbbbbbbbbb.......
.......bllllllllllllllllb.......
.......bllllllbbbbllllllb.......
.......bllllllllllllllllb.......
.......bllllllllllllllllb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbllllllbjjjb.......
.......bjjjbbbllllllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbbbbbbbllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbllllllllbjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjbbbbbbbbbbjjjb.......
.......bjjjjjjjjjjjjjjjjb.......
.......bbbbbbbbbbbbbbbbbb.......
................................
................................$$),
(7, 'commit', $$..llllllllllllllllllllllllllll..
..bbbbbbbbbbbbbbbbbbbbbbbbbbbb..
..bbblllblllblblblblblblllbbbb..
..bbblbbblblblllblllblbblbbbbb..
..bbblbbblblblllblllblbblbbbbb..
..bbblbbblblblblblblblbblbbbbb..
..bbblllblllblblblblblbblbbbbb..
..llllllllllllllllllllllllllll..
................................
...........llllllllll...........
.........llllllbbllllll.........
........lllbbbbbbbbbblll........
.......lllbbbeefggdbbblll.......
......llbbbeefghdeefgbbbll......
.....lllbbefghdeefghdebblll.....
.....llbbfghdeffghdeefgbbll.....
....llbbggdeffghdeffghdebbll....
....llbbdeefghdefgghdeefbbll....
....llbeefghdefghhdeffggdbll....
....llbfghdefghidefgghdeebll....
....lbbgdeffgidefghhdeefgbbl....
....lbbeefghdefghideffghdbbl....
....lbbfghdefghidefgghdeebbl....
....lbbgdeffgidefghhdeefgbbl....
....lbbeefghdefghideffghdbbl....
....lbbfghdefghidefgghdeebbl....
....lbbgdeffgidefghhdeefgbbl....
....lbbeefghdefghideffghdbbl....
....lbbfghdefghidefgghdeebbl....
....lbbgdeffgidefghhdeefgbbl....
....lbbeefghdefghideffghdbbl....
....lbbfghdefghidefgghdeebbl....$$);

-- Cada coluna de textura, pronta em cada altura possível. É um mipmap, só que
-- em uma visão materializada com índice.
CREATE MATERIALIZED VIEW tira AS
WITH pixel AS (
  SELECT id, u, v::int - 1 AS v, substr(linha, u + 1, 1) AS tom
  FROM textura, string_to_table(desenho, E'\n') WITH ORDINALITY AS l(linha, v), generate_series(0, 31) AS u
), trecho AS (  -- pixels vizinhos e iguais viram um trecho só
  SELECT id, u, tom, min(v) AS de, max(v) + 1 AS ate
  FROM (SELECT *, v - row_number() OVER (PARTITION BY id, u, tom ORDER BY v) AS ilha FROM pixel) AS p
  GROUP BY id, u, tom, ilha
), altura AS (  -- até 180 pixels, uma a uma; daí para cima, de 5 em 5%, só o miolo que cabe na tela
  SELECT n, CASE WHEN n <= 180 THEN n ELSE 180 * 1.05 ^ (n - 180) END::float8 AS h FROM generate_series(1, 210) AS n
)
SELECT n, id, u, string_agg(repeat(tom, fim - ini), '' ORDER BY de) AS px, sum(fim - ini)::int AS q
FROM altura, trecho, LATERAL (SELECT
  least(180, greatest(0, floor(de  * h / 32 - greatest(0, h - 180) / 2)))::int AS ini,
  least(180, greatest(0, floor(ate * h / 32 - greatest(0, h - 180) / 2)))::int AS fim) AS k
GROUP BY n, id, u;
CREATE UNIQUE INDEX ON tira (n, id, u);

-- As cores: 4 famílias (o prédio e as três empresas) em 12 distâncias. Cada item diz em que letra final
-- vira cada tom, com os tons mais comuns primeiro, porque o translate procura da esquerda para a direita.
CREATE TABLE tinta AS
  SELECT array_agg(para ORDER BY f, longe) AS cor
  FROM (SELECT f, longe, string_agg(chr(48 + 12 * f + greatest(0, ascii(k) - 97 - longe)), '' ORDER BY i) AS para
        FROM generate_series(0, 3) AS f, generate_series(0, 11) AS longe, string_to_table('fbclkijhadeg', NULL) WITH ORDINALITY AS l(k, i)
        GROUP BY f, longe) AS t;

-- ---------------------------------------------------------------------
-- 4. Quem joga é um usuário comum do banco, sem privilégio nenhum
-- ---------------------------------------------------------------------
CREATE FUNCTION livre(cel int[], x float8, y float8, x0 float8, y0 float8) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT cel[(floor(y)::int + 1) * 22 + floor(x)::int + 2] IS NULL OR (floor(x) = floor(x0) AND floor(y) = floor(y0))
$$;

CREATE FUNCTION guarda() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = jogo AS $$
BEGIN
  UPDATE mochila SET documentos = documentos + (NEW.tipo = 'documento')::int,
                     crachas = CASE WHEN NEW.tipo = 'crachá' THEN crachas || NEW.valor ELSE crachas END;
  RETURN NEW;
END $$;
CREATE TRIGGER guarda AFTER UPDATE OF pego ON objeto FOR EACH ROW WHEN (NEW.pego) EXECUTE FUNCTION guarda();

-- A trilha de luz no chão também é uma consulta: busca em largura sobre (casa, crachá), do jogador
-- até o objetivo mais próximo. Enxerga as três empresas, por isso roda com o privilégio do dono.
-- Um estado é casa * 4 + crachá; andar soma 4 ou 88, trocar de crachá mexe só nos dois últimos bits.
CREATE UNLOGGED TABLE trilha (ordem int PRIMARY KEY, x int, y int, empresa_id int);

CREATE FUNCTION tracar() RETURNS json LANGUAGE sql SECURITY DEFINER SET search_path = jogo AS $$
  DELETE FROM trilha;
  WITH RECURSIVE muro AS MATERIALIZED (  -- um bit por empresa; 7 barra todo mundo
    SELECT array_agg(b ORDER BY i) AS m
    FROM (SELECT i, bit_or(b) AS b
          FROM (SELECT i, CASE WHEN i % 22 IN (0, 21) OR i / 22 IN (0, 15) THEN 7 ELSE 0 END AS b FROM generate_series(0, 351) AS i
                UNION ALL
                SELECT (y + 1) * 22 + x + 1, CASE empresa_id WHEN 0 THEN 7 ELSE 1 << (empresa_id - 1) END FROM parede) AS t
          GROUP BY i) AS u
  ), eu AS MATERIALIZED (
    SELECT ((floor(y)::int + 1) * 22 + floor(x)::int + 1) * 4 + current_setting('app.empresa_id')::int AS s, crachas, documentos FROM jogador, mochila
  ), alvo AS MATERIALIZED (  -- documento só conta com o crachá da própria empresa; a saída, só com os três
    SELECT array_agg(((floor(y)::int + 1) * 22 + floor(x)::int + 1) * 4 + c) AS a
    FROM objeto, eu, generate_series(1, 3) AS c
    WHERE NOT pego AND CASE tipo WHEN 'documento' THEN c = empresa_id WHEN 'commit' THEN documentos = 3 ELSE true END
  ), busca AS (
    SELECT 0 AS n, '{}'::int[] AS antes, ARRAY[s] AS frente FROM eu
    UNION ALL
    SELECT n + 1, frente, nova
    FROM busca, LATERAL (
      SELECT array_agg(DISTINCT v) AS nova
      FROM muro, eu, unnest(frente) AS q, LATERAL (VALUES (q + 4), (q - 4), (q + 88), (q - 88), (q & -4 | 1), (q & -4 | 2), (q & -4 | 3)) AS w(v)
      WHERE m[(v >> 2) + 1] & (1 << ((v & 3) - 1)) = 0 AND (v & 3) = ANY (crachas) AND v <> ALL (antes) AND v <> ALL (frente)) AS k
    WHERE nova IS NOT NULL AND n < 150 AND NOT frente && (SELECT a FROM alvo)
  ), volta AS (  -- do objetivo para trás: troca de crachá o mais tarde possível e evita ziguezague
    SELECT n, (SELECT min(q) FROM unnest(frente) AS q WHERE q = ANY (a)) AS s, 0 AS passo
    FROM (SELECT n, frente, a FROM busca, alvo ORDER BY n DESC LIMIT 1) AS fim WHERE frente && a
    UNION ALL
    SELECT v.n - 1, p.s, v.s - p.s
    FROM volta AS v JOIN busca AS b ON b.n = v.n - 1, LATERAL (
      SELECT q AS s FROM unnest(b.frente) AS q WHERE abs(v.s - q) IN (4, 88) OR q >> 2 = v.s >> 2
      ORDER BY q >> 2 = v.s >> 2 DESC, v.s - q = v.passo DESC LIMIT 1) AS p
  ), grava AS (
    INSERT INTO trilha SELECT n, (s >> 2) % 22 - 1, (s >> 2) / 22 - 1, s & 3 FROM volta RETURNING *
  )
  SELECT json_build_object(
    'alvo', (SELECT json_build_object('tipo', o.tipo, 'valor', o.valor, 'empresa', o.empresa_id)
             FROM objeto AS o, (SELECT x, y FROM grava ORDER BY ordem DESC LIMIT 1) AS g WHERE NOT o.pego AND floor(o.x) = g.x AND floor(o.y) = g.y LIMIT 1),
    'caminho', (SELECT json_agg(json_build_array(x, y, empresa_id, 7 & ~m[(y + 1) * 22 + x + 2]) ORDER BY ordem) FROM grava, muro));  -- o último número diz quais crachás cabem na casa
$$;

CREATE ROLE jogador;
GRANT USAGE ON SCHEMA jogo TO jogador;
GRANT SELECT ON ALL TABLES IN SCHEMA jogo TO jogador;
GRANT INSERT, DELETE ON parede TO jogador;
GRANT UPDATE ON jogador, objeto TO jogador;

ANALYZE;
SET app.empresa_id = '1';

-- ---------------------------------------------------------------------
-- 5. O quadro. Um comando só: anda, bate na parede, recolhe e desenha.
--    $1 largura  $2 altura  $3 giro  $4 frente  $5 lado  $6 tempo
--    $7 foco (pixels que uma casa ocupa a uma casa de distância)
--    $8 e $9: qual pedaço da trilha acender no chão
-- ---------------------------------------------------------------------
PREPARE quadro(int, int, float8, float8, float8, float8, float8, int, int) AS
WITH RECURSIVE mapa AS MATERIALIZED (  -- as paredes que ESTE crachá enxerga; 4 é a borda, onde o mundo acaba
  SELECT array_agg(e ORDER BY i) AS cel
  FROM (SELECT i, max(e) AS e
        FROM (SELECT i, CASE WHEN i % 22 IN (0, 21) OR i / 22 IN (0, 15) THEN 4 END AS e FROM generate_series(0, 22 * 16 - 1) AS i
              UNION ALL
              SELECT (y + 1) * 22 + x + 1, empresa_id FROM parede) AS t
        GROUP BY i) AS u
), passo AS (
  SELECT x, y, ang + $3 AS ang,
         cos(ang + $3) * $4 - sin(ang + $3) * $5 AS dx,
         sin(ang + $3) * $4 + cos(ang + $3) * $5 AS dy
  FROM jogador
), eu AS (  -- física: cada eixo só anda se a casa da frente estiver livre
  UPDATE jogador AS j
  SET ang = p.ang, quadros = j.quadros + 1,
      x = CASE WHEN livre(cel, p.x + p.dx + sign(p.dx) * .24, p.y, p.x, p.y) THEN p.x + p.dx ELSE p.x END,
      y = CASE WHEN livre(cel, p.x, p.y + p.dy + sign(p.dy) * .24, p.x, p.y) THEN p.y + p.dy ELSE p.y END
  FROM passo AS p, mapa
  RETURNING j.x, j.y, j.ang, j.quadros, cos(j.ang) AS co, sin(j.ang) AS se
), pego AS (  -- só dá para recolher o que se enxerga
  UPDATE objeto AS o SET pego = true FROM eu
  WHERE NOT o.pego AND o.tipo <> 'commit' AND (o.x - eu.x) ^ 2 + (o.y - eu.y) ^ 2 < .3
  RETURNING o.tipo, o.empresa_id, o.valor
), raio AS (  -- um raio por coluna da tela, andando de casa em casa até bater
  SELECT c, x, y, dx, dy, floor(x)::int AS mx, floor(y)::int AS my, abs(1 / dx) AS ddx, abs(1 / dy) AS ddy,
         CASE WHEN dx < 0 THEN x - floor(x) ELSE floor(x) + 1 - x END * abs(1 / dx) AS tx,
         CASE WHEN dy < 0 THEN y - floor(y) ELSE floor(y) + 1 - y END * abs(1 / dy) AS ty,
         0::float8 AS dist, 0 AS lado, 0 AS n, NULL::int AS e
  FROM (SELECT c, x, y, co - se * k + 1e-9 AS dx, se + co * k + 1e-9 AS dy
        FROM eu, (SELECT c, ((c * 2 + 1) - $1) / (2 * $7) AS k FROM generate_series(0, $1 - 1) AS c) AS l
        OFFSET 0) AS r
  UNION ALL
  SELECT c, x, y, dx, dy, nx, ny, ddx, ddy,
         CASE WHEN tx < ty THEN tx + ddx ELSE tx END, CASE WHEN tx < ty THEN ty ELSE ty + ddy END,
         least(tx, ty), CASE WHEN tx < ty THEN 0 ELSE 1 END, n + 1,
         (SELECT cel FROM mapa)[(ny + 1) * 22 + nx + 2]
  FROM (SELECT r.*, CASE WHEN tx < ty THEN mx + sign(dx)::int ELSE mx END AS nx,
                    CASE WHEN tx < ty THEN my ELSE my + sign(dy)::int END AS ny
        FROM raio AS r WHERE e IS NULL AND n < 40) AS k
), coluna AS MATERIALIZED (  -- altura da parede em cada coluna e ponto exato da textura
  SELECT c, c / 2 AS g, e, lado, dist, least($2, 180, greatest(1, h::int)) AS v, least(31, floor((f - floor(f)) * 32)::int) AS u,
         CASE WHEN h <= 180 THEN greatest(1, h::int) ELSE least(210, 180 + (ln(h / 180) / ln(1.05::float8))::int) END AS n
  FROM (SELECT c, e, lado, dist, $7 * .96::float8 / dist AS h,  -- .96 é o pé-direito
               CASE WHEN lado = 0 THEN (y + dist * dy) * sign(dx) ELSE (x + dist * dx) * -sign(dy) END AS f
        FROM (SELECT c, x, y, dx, dy, lado, CASE WHEN e < 4 THEN e ELSE 0 END AS e,  -- sem parede no caminho, só o horizonte
                     CASE WHEN e < 4 THEN greatest(dist, .05::float8) ELSE 99 END AS dist
              FROM raio WHERE e IS NOT NULL OR n = 40) AS r OFFSET 0) AS k
), degrade AS MATERIALIZED (  -- o piso sem as linhas: só escurece com a distância
  SELECT string_agg(chr(96 + greatest(0, 4 - ($7 * .384::float8 / (l + .5::float8))::int)), '' ORDER BY l) AS px FROM generate_series(0, $2 / 2 - 1) AS l
), risca AS (  -- em que alturas cada par de colunas cruza as linhas da grade do chão
  SELECT g, de, greatest(de, least($2 / 2, ($7 * .48::float8 / greatest(ta, tb))::int)) AS ini, least($2 / 2, greatest(1 + ($7 * .48::float8 / greatest(ta, tb))::int, ($7 * .48::float8 / least(ta, tb))::int)) AS fim,
         chr(96 + greatest(0, 11 - (ta * 1.15::float8)::int)) AS tom
  FROM (SELECT g, de, (m - o) / v AS ta, greatest(.01, (m + .028::float8 - o) / v) AS tb
        FROM (SELECT g, de, x, y, co - se * k AS vx, se + co * k AS vy, longe
              FROM eu, (SELECT g, least($2 / 2, greatest(min(v) / 2 - 1, 0)) AS de, least(9.5::float8, max(dist)) AS longe, ((g * 4 + 2) - $1) / (2 * $7) AS k FROM coluna GROUP BY g) AS q OFFSET 0) AS a,
             LATERAL (VALUES (x, vx), (y, vy)) AS eixo(o, v), LATERAL generate_series(ceil(least(o, o + v * longe))::int, floor(greatest(o, o + v * longe))::int) AS m
        OFFSET 0) AS k
  WHERE ta > .01
  UNION ALL
  SELECT g, least($2 / 2, greatest(min(v) / 2 - 1, 0)), $2 / 2, $2 / 2, '' FROM coluna GROUP BY g  -- fecha a coluna até embaixo
), piso AS MATERIALIZED (
  SELECT g, repeat('`', min(de)) || string_agg(substr(px, ate + 1, greatest(0, ini - ate)) || repeat(tom, fim - greatest(ini, ate)), '' ORDER BY ini, fim) AS px
  FROM (SELECT g, de, ini, fim, tom, greatest(de, max(fim) OVER (PARTITION BY g ORDER BY ini, fim ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)) AS ate FROM risca) AS r, degrade
  GROUP BY g
), fundo AS MATERIALIZED (  -- o teto é o piso de cabeça para baixo e mais escuro
  SELECT g, px AS chao, translate(reverse(px), '`abcdefghijk', '```aabbccdde') AS teto FROM piso
), luz AS (  -- a trilha: cada casa do caminho é um disco aceso no chão, em uma onda que corre para o objetivo
  SELECT d AS prof, $1 * .5::float8 + l / d * $7 AS cx, $2 * .5::float8 + $7 * .48::float8 / d AS cy, $7 * .12::float8 / d AS rx, $7 * .058::float8 / (d * d) AS ry,
         chr(71 - least(8, (1.7::float8 * ($6 * 7 - ordem - 6 * floor(($6 * 7 - ordem) / 6)))::int)) AS tom
  FROM (SELECT ordem, (t.x + .5::float8 - eu.x) * co + (t.y + .5::float8 - eu.y) * se AS d, (t.y + .5::float8 - eu.y) * co - (t.x + .5::float8 - eu.x) * se AS l
        FROM trilha AS t, eu WHERE ordem BETWEEN $8 AND $9 OFFSET 0) AS k
  WHERE d BETWEEN .4 AND 9
), pocas AS (
  SELECT c.c, (cy - ry * m)::int AS topo, repeat(tom, greatest(1, (2 * ry * m)::int)) AS px
  FROM luz JOIN coluna AS c ON c.c BETWEEN cx - rx AND cx + rx AND c.dist > luz.prof
  CROSS JOIN LATERAL (SELECT sqrt(greatest(0, 1 - ((c.c - cx) / rx) ^ 2)) AS m) AS z
), sprite AS (  -- objetos visíveis, já em coordenadas de tela
  SELECT id, d AS prof, tipo, empresa_id, valor, $1 * .5::float8 + l / d * $7 AS cx,
         $7 * .96::float8 / d * CASE tipo WHEN 'commit' THEN 1 ELSE .62 END::float8 AS h
  FROM (SELECT o.*, (o.x - eu.x) * co + (o.y - eu.y) * se AS d, (o.y - eu.y) * co - (o.x - eu.x) * se AS l
        FROM objeto AS o, eu WHERE NOT o.pego OFFSET 0) AS k
  WHERE d > .25
), recorte AS (  -- cada sprite vira tiras verticais; a parede da frente esconde a tira
  SELECT s.prof, c.c, ($2 - least(q, $2)) / 2 + (sin($6 * 2.4 + s.id) * s.h * CASE tipo WHEN 'commit' THEN 0 ELSE .06 END)::int AS topo,
         translate(substr(t.px, greatest(0, q - $2) / 2 + 1, $2), 'fbclkijhadeg', cor[1 + 12 * CASE tipo WHEN 'crachá' THEN valor ELSE s.empresa_id END + least(6, (s.prof * .45)::int)]) AS px
  FROM sprite AS s
  JOIN coluna AS c ON c.c >= s.cx - s.h / 2 AND c.c < s.cx + s.h / 2 AND c.dist > s.prof
  CROSS JOIN tinta
  CROSS JOIN LATERAL (SELECT px, q FROM tira WHERE id = CASE tipo WHEN 'documento' THEN 4 WHEN 'commit' THEN 7 ELSE 3 + valor END
                AND u = least(31, floor((c.c - s.cx + s.h / 2) / s.h * 32)::int)
                AND n = CASE WHEN s.h <= 180 THEN greatest(1, s.h::int) ELSE least(210, 180 + (ln(s.h / 180) / ln(1.05::float8))::int) END OFFSET 0) AS t
)
SELECT (SELECT string_agg(left(teto, ($2 - v) / 2)
          || translate(CASE WHEN q = v THEN t.px ELSE substr(t.px, (q - v) / 2 + 1, v) END, 'fbclkijhadeg', cor[1 + 12 * e + least(11, (dist * .62::float8 + lado)::int)])
          || right(chao, $2 - v - ($2 - v) / 2), '' ORDER BY c)
        FROM coluna AS k JOIN fundo USING (g), tinta, LATERAL (SELECT px, q FROM tira WHERE n = k.n AND id = k.e AND u = k.u OFFSET 0) AS t) AS tela,
       concat_ws('/', (SELECT string_agg(c || ',' || topo || ',' || px, '/') FROM pocas), (SELECT string_agg(c || ',' || topo || ',' || px, '/' ORDER BY prof DESC) FROM recorte)) AS recortes,
       (SELECT json_agg(pego) FROM pego) AS pegos,
       (SELECT (o.x - eu.x) ^ 2 + (o.y - eu.y) ^ 2 < .35 FROM objeto AS o WHERE tipo = 'commit') AS na_saida,
       eu.x, eu.y, eu.ang, eu.quadros
FROM eu;
