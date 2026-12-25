-- =====================================================================
--  O banco das provas: duas empresas na mesma tabela.
--  Nomes e valores inventados. Roda em um PostgreSQL 19 de verdade
--  (PGlite), dentro da aba de quem visita.
-- =====================================================================

CREATE SCHEMA rh;
SET search_path = rh;

CREATE TABLE funcionario (
  id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id bigint NOT NULL,
  nome text NOT NULL,
  cargo text NOT NULL,
  salario numeric(10, 2) NOT NULL
);
INSERT INTO funcionario (empresa_id, nome, cargo, salario) VALUES
  (42, 'Ana Beatriz Lopes',   'Analista de RH',        4200),
  (7,  'Otávio Brandão',      'Diretor financeiro',   28500),
  (42, 'Bruno Teixeira',      'Eletricista',           3150),
  (42, 'Carla Mendonça',      'Supervisora',           5300),
  (7,  'Helena Prado',        'Presidente',           41000),
  (42, 'Diego Farias',        'Vigilante',             2480),
  (7,  'Marcos Vilela',       'Gerente comercial',    14200),
  (42, 'Eduarda Pires',       'Recepcionista',         2100),
  (42, 'Fábio Nunes',         'Técnico de segurança',  3900),
  (7,  'Renata Siqueira',     'Advogada',             12800);

-- cada empresa enxerga só as próprias linhas
ALTER TABLE funcionario ENABLE ROW LEVEL SECURITY;
ALTER TABLE funcionario FORCE ROW LEVEL SECURITY;

CREATE POLICY por_empresa ON funcionario
  USING (empresa_id = current_setting('app.empresa_id')::bigint);

-- a aplicação conecta com um papel comum, que só lê
CREATE ROLE app_rh;
GRANT USAGE ON SCHEMA rh TO app_rh;
GRANT SELECT ON funcionario TO app_rh;

-- e nem uma injeção de SQL consegue trocar de empresa por dentro de um SELECT
REVOKE EXECUTE ON FUNCTION set_config(text, text, boolean) FROM PUBLIC;

-- o lote de contracheques da prova de transação
CREATE TABLE contracheque (id int PRIMARY KEY, publicado boolean NOT NULL DEFAULT false);
INSERT INTO contracheque SELECT n FROM generate_series(1, 400) AS n;
