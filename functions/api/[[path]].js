// API do Projeto Maromba — Cloudflare Pages Functions + D1
// Variáveis no Cloudflare: DB (binding D1) e SENHA (segredo com a senha do grupo).
// Toda chamada (menos GET de foto) exige o cabeçalho X-Senha.
// Alterar dados de uma pessoa exige X-Pessoa + X-Token, gerados no cadastro.

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (msg, status = 400) => json({ erro: msg }, status);
const agora = () => new Date().toISOString();
const novoId = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
async function hash(txt) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function iguais(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const idValido = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);

async function quemE(req, env) {
  const id = req.headers.get('x-pessoa'), tok = req.headers.get('x-token');
  if (!idValido(id) || !tok) return null;
  const p = await env.DB.prepare('SELECT id, token_hash FROM pessoas WHERE id = ?').bind(id).first();
  if (!p || !iguais(p.token_hash, await hash(tok))) return null;
  return p.id;
}

function limparMaquinas(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 60).map(m => ({
    nome: texto(m && m.nome, 80) || 'Máquina',
    inicio: texto(m && m.inicio, 40),
    fim: m && m.fim ? texto(m.fim, 40) : null,
    series: Array.isArray(m && m.series) ? m.series.slice(0, 50).map(s => ({
      carga: Math.max(0, Math.min(2000, Number(s && s.carga) || 0)),
      reps: Math.max(0, Math.min(1000, parseInt(s && s.reps, 10) || 0)),
      hora: texto(s && s.hora, 40),
    })) : [],
  }));
}
const limparFotos = l => (Array.isArray(l) ? l.filter(idValido).slice(0, 20) : []);

export async function onRequest({ request: req, env, params }) {
  const partes = params.path || [];
  const [rota, id] = partes;
  const m = req.method;

  // Fotos podem ser lidas sem senha (ids são aleatórios e impossíveis de adivinhar)
  if (rota === 'fotos' && m === 'GET' && idValido(id)) {
    const f = await env.DB.prepare('SELECT tipo, bytes FROM fotos WHERE id = ?').bind(id).first();
    if (!f) return new Response('não encontrada', { status: 404 });
    return new Response(new Uint8Array(f.bytes), { headers: { 'content-type': f.tipo, 'cache-control': 'public, max-age=31536000, immutable' } });
  }

  if (!env.SENHA || !iguais(req.headers.get('x-senha') || '', env.SENHA)) return erro('Senha do grupo incorreta.', 401);

  try {
    // Confere a senha
    if (rota === 'senha' && m === 'GET') return json({ ok: true });

    // Tudo de uma vez: pessoas, academias e treinos dos últimos 400 dias
    if (rota === 'estado' && m === 'GET') {
      const desde = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
      const [p, a, t] = await env.DB.batch([
        env.DB.prepare('SELECT id, nome, foto, criado FROM pessoas ORDER BY criado'),
        env.DB.prepare('SELECT id, nome, foto, pessoa_id, criado FROM academias ORDER BY nome'),
        env.DB.prepare('SELECT * FROM treinos WHERE data >= ? ORDER BY inicio DESC').bind(desde),
      ]);
      return json({
        pessoas: p.results,
        academias: a.results,
        treinos: t.results.map(r => ({ ...r, maquinas: JSON.parse(r.maquinas || '[]'), fotos: JSON.parse(r.fotos || '[]') })),
      });
    }

    // Envio de foto (corpo = a imagem). Liberado só com a senha, para o cadastro poder enviar foto.
    if (rota === 'fotos' && m === 'POST') {
      const tipo = (req.headers.get('content-type') || '').split(';')[0];
      if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return erro('Envie uma imagem JPG, PNG ou WebP.');
      const bytes = await req.arrayBuffer();
      if (bytes.byteLength > 900 * 1024) return erro('Foto grande demais.');
      const fid = novoId();
      await env.DB.prepare('INSERT INTO fotos (id, tipo, bytes, pessoa_id, criado) VALUES (?, ?, ?, ?, ?)')
        .bind(fid, tipo, bytes, await quemE(req, env), agora()).run();
      return json({ id: fid });
    }

    // Cadastro de pessoa
    if (rota === 'pessoas' && m === 'POST' && !id) {
      const b = await req.json();
      const nome = texto(b.nome, 40);
      if (!nome) return erro('Digite seu nome.');
      const pid = novoId(8), token = novoId(24);
      await env.DB.prepare('INSERT INTO pessoas (id, nome, foto, token_hash, criado) VALUES (?, ?, ?, ?, ?)')
        .bind(pid, nome, idValido(b.foto) ? b.foto : null, await hash(token), agora()).run();
      return json({ id: pid, token });
    }

    const eu = await quemE(req, env);
    if (!eu) return erro('Cadastro não encontrado neste aparelho. Cadastre-se ou use seu código de acesso.', 403);

    if (rota === 'eu' && m === 'GET') return json({ id: eu });

    if (rota === 'pessoas' && m === 'PUT' && id === eu) {
      const b = await req.json();
      const nome = texto(b.nome, 40);
      if (!nome) return erro('Digite seu nome.');
      await env.DB.prepare('UPDATE pessoas SET nome = ?, foto = ? WHERE id = ?').bind(nome, idValido(b.foto) ? b.foto : null, eu).run();
      return json({ ok: true });
    }

    if (rota === 'academias' && m === 'POST' && !id) {
      const b = await req.json();
      const nome = texto(b.nome, 60);
      if (!nome) return erro('Digite o nome da academia.');
      const existe = await env.DB.prepare('SELECT id FROM academias WHERE lower(nome) = lower(?)').bind(nome).first();
      if (existe) return erro('Essa academia já está cadastrada.');
      const aid = novoId(8);
      await env.DB.prepare('INSERT INTO academias (id, nome, foto, pessoa_id, criado) VALUES (?, ?, ?, ?, ?)')
        .bind(aid, nome, idValido(b.foto) ? b.foto : null, eu, agora()).run();
      return json({ id: aid });
    }

    if (rota === 'academias' && m === 'PUT' && idValido(id)) {
      const b = await req.json();
      const r = await env.DB.prepare('UPDATE academias SET foto = ? WHERE id = ? AND pessoa_id = ?').bind(idValido(b.foto) ? b.foto : null, id, eu).run();
      return r.meta.changes ? json({ ok: true }) : erro('Só quem cadastrou pode trocar a foto.', 403);
    }

    if (rota === 'treinos' && m === 'PUT' && idValido(id)) {
      const b = await req.json();
      const dono = await env.DB.prepare('SELECT pessoa_id FROM treinos WHERE id = ?').bind(id).first();
      if (dono && dono.pessoa_id !== eu) return erro('Esse treino é de outra pessoa.', 403);
      const data = /^\d{4}-\d{2}-\d{2}$/.test(b.data) ? b.data : agora().slice(0, 10);
      await env.DB.prepare(`INSERT INTO treinos (id, pessoa_id, academia_id, local, data, inicio, fim, maquinas, fotos, atualizado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET academia_id = excluded.academia_id, local = excluded.local, data = excluded.data,
          inicio = excluded.inicio, fim = excluded.fim, maquinas = excluded.maquinas, fotos = excluded.fotos, atualizado = excluded.atualizado`)
        .bind(id, eu, idValido(b.academia) ? b.academia : null, texto(b.local, 60), data, texto(b.inicio, 40) || agora(),
          b.fim ? texto(b.fim, 40) : null, JSON.stringify(limparMaquinas(b.maquinas)), JSON.stringify(limparFotos(b.fotos)), agora())
        .run();
      return json({ ok: true });
    }

    if (rota === 'treinos' && m === 'DELETE' && idValido(id)) {
      await env.DB.prepare('DELETE FROM treinos WHERE id = ? AND pessoa_id = ?').bind(id, eu).run();
      return json({ ok: true });
    }

    return erro('Rota não encontrada.', 404);
  } catch (e) {
    return erro('Erro no servidor: ' + (e && e.message || e), 500);
  }
}
