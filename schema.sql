CREATE TABLE IF NOT EXISTS pessoas (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  foto TEXT,
  token_hash TEXT NOT NULL,
  criado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS academias (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  foto TEXT,
  pessoa_id TEXT NOT NULL,
  criado TEXT NOT NULL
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
  atualizado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS treinos_data ON treinos(data);
CREATE TABLE IF NOT EXISTS fotos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  bytes BLOB NOT NULL,
  pessoa_id TEXT,
  criado TEXT NOT NULL
);
