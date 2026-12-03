CREATE TABLE IF NOT EXISTS pessoas (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  foto TEXT,
  login TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  senha_sal TEXT NOT NULL,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessoes (
  token_hash TEXT PRIMARY KEY,
  pessoa_id TEXT NOT NULL,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS credenciais (
  id TEXT PRIMARY KEY,
  pessoa_id TEXT NOT NULL,
  chave BLOB NOT NULL,
  alg INTEGER NOT NULL,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS desafios (
  id TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tentativas (
  chave TEXT PRIMARY KEY,
  quantidade INTEGER NOT NULL,
  janela TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS grupos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT,
  foto TEXT,
  tipo TEXT NOT NULL DEFAULT 'competicao',
  dono_id TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS membros (
  grupo_id TEXT NOT NULL,
  pessoa_id TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'membro',
  status TEXT NOT NULL DEFAULT 'pendente',
  criado TEXT NOT NULL,
  PRIMARY KEY (grupo_id, pessoa_id)
);
CREATE INDEX IF NOT EXISTS membros_pessoa ON membros(pessoa_id);
-- "academias" guarda os locais de treino de cada pessoa (academia, quadra, parque...)
CREATE TABLE IF NOT EXISTS academias (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  foto TEXT,
  pessoa_id TEXT NOT NULL,
  esportes TEXT NOT NULL DEFAULT '[]',
  criado TEXT NOT NULL
);
-- catálogo de exercícios de cada pessoa: foto do aparelho e músculos trabalhados
CREATE TABLE IF NOT EXISTS exercicios (
  pessoa_id TEXT NOT NULL,
  chave TEXT NOT NULL,
  nome TEXT NOT NULL,
  foto TEXT,
  musculos TEXT NOT NULL DEFAULT '[]',
  atualizado TEXT NOT NULL,
  PRIMARY KEY (pessoa_id, chave)
);
CREATE TABLE IF NOT EXISTS treinos (
  id TEXT PRIMARY KEY,
  pessoa_id TEXT NOT NULL,
  academia_id TEXT,
  local TEXT,
  data TEXT NOT NULL,
  inicio TEXT NOT NULL,
  fim TEXT,
  maquinas TEXT NOT NULL DEFAULT '[]',
  fotos TEXT NOT NULL DEFAULT '[]',
  esporte TEXT NOT NULL DEFAULT 'musculacao',
  dados TEXT NOT NULL DEFAULT '{}',
  atualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS treinos_data ON treinos(data);
CREATE INDEX IF NOT EXISTS treinos_pessoa ON treinos(pessoa_id);
CREATE TABLE IF NOT EXISTS fotos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  bytes BLOB NOT NULL,
  pessoa_id TEXT,
  criado TEXT NOT NULL
);
