// API do Projeto Maromba — Cloudflare Pages Functions + D1
// Variáveis no Cloudflare: DB (binding D1) e SENHA (segredo com a senha do grupo).
// - A senha do grupo só é pedida no cadastro (e para enviar a foto do cadastro).
// - Login: usuário + senha pessoal, ou Face ID / digital (passkey / WebAuthn).
// - Depois de entrar, toda chamada usa o cabeçalho X-Sessao.

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const erro = (msg, status = 400) => json({ erro: msg }, status);
const agora = () => new Date().toISOString();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const novoId = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async txt => hex(await crypto.subtle.digest('SHA-256', typeof txt === 'string' ? new TextEncoder().encode(txt) : txt));
function iguais(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const idValido = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const loginValido = v => typeof v === 'string' && /^[a-z0-9._]{3,20}$/.test(v);

// ---------- base64url ----------
const b64uParaBytes = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const bytesParaB64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---------- senha pessoal (PBKDF2) ----------
async function hashSenha(senha, salHex) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  const sal = Uint8Array.from(salHex.match(/../g), h => parseInt(h, 16));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 100000 }, chave, 256));
}

// ---------- limite de tentativas (contra quem tenta adivinhar senha) ----------
async function bloqueado(env, chave, max) {
  const janela = new Date().toISOString().slice(0, 13); // por hora
  const r = await env.DB.prepare('SELECT quantidade, janela FROM tentativas WHERE chave = ?').bind(chave).first();
  return r && r.janela === janela && r.quantidade >= max;
}
async function contarFalha(env, chave) {
  const janela = new Date().toISOString().slice(0, 13);
  await env.DB.prepare(`INSERT INTO tentativas (chave, quantidade, janela) VALUES (?, 1, ?)
    ON CONFLICT(chave) DO UPDATE SET quantidade = CASE WHEN janela = excluded.janela THEN quantidade + 1 ELSE 1 END, janela = excluded.janela`)
    .bind(chave, janela).run();
}

// ---------- sessões ----------
async function criarSessao(env, pessoaId) {
  const token = novoId(24);
  await env.DB.prepare('INSERT INTO sessoes (token_hash, pessoa_id, criado) VALUES (?, ?, ?)').bind(await sha(token), pessoaId, agora()).run();
  return token;
}
async function quemE(req, env) {
  const tok = req.headers.get('x-sessao');
  if (!tok || tok.length > 100) return null;
  const s = await env.DB.prepare('SELECT pessoa_id FROM sessoes WHERE token_hash = ?').bind(await sha(tok)).first();
  return s ? s.pessoa_id : null;
}

// ---------- passkeys (Face ID / digital) ----------
async function novoDesafio(env) {
  const id = novoId(8), valor = bytesParaB64u(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare("DELETE FROM desafios WHERE criado < ?").bind(new Date(Date.now() - 10 * 60e3).toISOString()).run();
  await env.DB.prepare('INSERT INTO desafios (id, valor, criado) VALUES (?, ?, ?)').bind(id, valor, agora()).run();
  return { id, valor };
}
async function usarDesafio(env, id) {
  if (!idValido(id)) return null;
  const d = await env.DB.prepare('SELECT valor, criado FROM desafios WHERE id = ?').bind(id).first();
  await env.DB.prepare('DELETE FROM desafios WHERE id = ?').bind(id).run();
  if (!d || Date.now() - new Date(d.criado).getTime() > 5 * 60e3) return null;
  return d.valor;
}
function conferirClientData(cdBytes, tipo, desafio, origem) {
  const cd = JSON.parse(new TextDecoder().decode(cdBytes));
  return cd.type === tipo && cd.challenge === desafio && cd.origin === origem;
}
// Assinatura ECDSA vem em DER; o WebCrypto quer r||s com 32 bytes cada
function derParaRaw(der) {
  let i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
  const ler = () => { i++; const n = der[i++]; let v = der.slice(i, i + n); i += n; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  const r = ler(), s = ler(), out = new Uint8Array(64); out.set(r, 0); out.set(s, 32); return out;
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
  const [rota, id, extra] = params.path || [];
  const m = req.method;
  const url = new URL(req.url);
  const origem = url.origin, rpId = url.hostname;
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const senhaGrupoOk = () => env.SENHA && iguais(req.headers.get('x-senha') || '', env.SENHA);

  try {
    // Fotos podem ser lidas sem login (ids são aleatórios e impossíveis de adivinhar)
    if (rota === 'fotos' && m === 'GET' && idValido(id)) {
      const f = await env.DB.prepare('SELECT tipo, bytes FROM fotos WHERE id = ?').bind(id).first();
      if (!f) return new Response('não encontrada', { status: 404 });
      return new Response(new Uint8Array(f.bytes), { headers: { 'content-type': f.tipo, 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    // ----- confere a senha do grupo (antes do cadastro) -----
    if (rota === 'senha' && m === 'GET') {
      if (await bloqueado(env, 'grupo:' + ip, 20)) return erro('Muitas tentativas. Tente daqui a pouco.', 429);
      if (!senhaGrupoOk()) { await contarFalha(env, 'grupo:' + ip); return erro('Senha do grupo incorreta.', 401); }
      return json({ ok: true });
    }

    // ----- cadastro -----
    if (rota === 'pessoas' && m === 'POST' && !id) {
      if (!senhaGrupoOk()) return erro('Senha do grupo incorreta.', 401);
      const b = await req.json();
      const nome = texto(b.nome, 40), login = texto(b.login, 20).toLowerCase(), senha = typeof b.senha === 'string' ? b.senha : '';
      if (!nome) return erro('Digite seu nome.');
      if (!loginValido(login)) return erro('Usuário: 3 a 20 letras minúsculas, números, ponto ou _.');
      if (senha.length < 6 || senha.length > 100) return erro('A senha precisa ter pelo menos 6 caracteres.');
      if (await env.DB.prepare('SELECT 1 FROM pessoas WHERE login = ?').bind(login).first()) return erro('Esse usuário já existe. Escolha outro.');
      const pid = novoId(8), sal = novoId(16);
      await env.DB.prepare('INSERT INTO pessoas (id, nome, foto, login, senha_hash, senha_sal, criado) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(pid, nome, idValido(b.foto) ? b.foto : null, login, await hashSenha(senha, sal), sal, agora()).run();
      return json({ id: pid, sessao: await criarSessao(env, pid) });
    }

    // ----- login com usuário e senha -----
    if (rota === 'login' && m === 'POST') {
      const b = await req.json();
      const login = texto(b.login, 20).toLowerCase(), senha = typeof b.senha === 'string' ? b.senha : '';
      if (await bloqueado(env, 'login:' + login, 10) || await bloqueado(env, 'ip:' + ip, 30)) return erro('Muitas tentativas. Tente de novo em uma hora.', 429);
      const p = await env.DB.prepare('SELECT id, senha_hash, senha_sal FROM pessoas WHERE login = ?').bind(login).first();
      if (!p || !iguais(p.senha_hash, await hashSenha(senha, p.senha_sal))) {
        await contarFalha(env, 'login:' + login); await contarFalha(env, 'ip:' + ip);
        return erro('Usuário ou senha incorretos.', 401);
      }
      return json({ id: p.id, sessao: await criarSessao(env, p.id) });
    }

    // ----- login com Face ID: 1) pedir desafio  2) enviar assinatura -----
    if (rota === 'passkey' && id === 'desafio' && m === 'GET') return json({ ...(await novoDesafio(env)), rpId });
    if (rota === 'passkey' && id === 'entrar' && m === 'POST') {
      const b = await req.json();
      const desafio = await usarDesafio(env, b.desafio);
      if (!desafio) return erro('Tempo esgotado. Tente de novo.', 400);
      const cred = await env.DB.prepare('SELECT pessoa_id, chave, alg FROM credenciais WHERE id = ?').bind(texto(b.credId, 400)).first();
      if (!cred) return erro('Face ID não cadastrado neste site. Entre com usuário e senha e ative de novo.', 401);
      const cd = b64uParaBytes(b.clientDataJSON), ad = b64uParaBytes(b.authenticatorData), sig = b64uParaBytes(b.assinatura);
      if (!conferirClientData(cd, 'webauthn.get', desafio, origem)) return erro('Verificação inválida.', 401);
      const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rpId)));
      if (!rpHash.every((v, i) => v === ad[i]) || !(ad[32] & 0x01)) return erro('Verificação inválida.', 401);
      const dados = new Uint8Array(ad.length + 32); dados.set(ad, 0); dados.set(new Uint8Array(await crypto.subtle.digest('SHA-256', cd)), ad.length);
      let ok = false;
      if (cred.alg === -7) {
        const k = await crypto.subtle.importKey('spki', new Uint8Array(cred.chave), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derParaRaw(sig), dados);
      } else if (cred.alg === -257) {
        const k = await crypto.subtle.importKey('spki', new Uint8Array(cred.chave), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
        ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, sig, dados);
      }
      if (!ok) return erro('Verificação inválida.', 401);
      return json({ id: cred.pessoa_id, sessao: await criarSessao(env, cred.pessoa_id) });
    }

    // Envio de foto: com login, ou com a senha do grupo (foto do cadastro)
    if (rota === 'fotos' && m === 'POST') {
      const eu = await quemE(req, env);
      if (!eu && !senhaGrupoOk()) return erro('Entre para enviar fotos.', 401);
      const tipo = (req.headers.get('content-type') || '').split(';')[0];
      if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return erro('Envie uma imagem JPG, PNG ou WebP.');
      const bytes = await req.arrayBuffer();
      if (bytes.byteLength > 900 * 1024) return erro('Foto grande demais.');
      const fid = novoId();
      await env.DB.prepare('INSERT INTO fotos (id, tipo, bytes, pessoa_id, criado) VALUES (?, ?, ?, ?, ?)').bind(fid, tipo, bytes, eu, agora()).run();
      return json({ id: fid });
    }

    // ----- daqui para baixo, só com login -----
    const eu = await quemE(req, env);
    if (!eu) return erro('Sua sessão acabou. Entre de novo.', 401);

    if (rota === 'sair' && m === 'POST') {
      await env.DB.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha(req.headers.get('x-sessao'))).run();
      return json({ ok: true });
    }

    if (rota === 'eu' && m === 'GET') {
      const p = await env.DB.prepare('SELECT id, nome, foto, login FROM pessoas WHERE id = ?').bind(eu).first();
      const n = await env.DB.prepare('SELECT count(*) AS n FROM credenciais WHERE pessoa_id = ?').bind(eu).first();
      return json({ ...p, passkeys: n.n });
    }

    // Ativar Face ID: 1) pedir desafio  2) enviar a chave pública gerada pelo celular
    if (rota === 'passkey' && id === 'novo' && m === 'GET') {
      const p = await env.DB.prepare('SELECT login, nome FROM pessoas WHERE id = ?').bind(eu).first();
      return json({ ...(await novoDesafio(env)), rpId, usuario: { id: bytesParaB64u(new TextEncoder().encode(eu)), login: p.login, nome: p.nome } });
    }
    if (rota === 'passkey' && id === 'novo' && m === 'POST') {
      const b = await req.json();
      const desafio = await usarDesafio(env, b.desafio);
      if (!desafio) return erro('Tempo esgotado. Tente de novo.', 400);
      if (!conferirClientData(b64uParaBytes(b.clientDataJSON), 'webauthn.create', desafio, origem)) return erro('Verificação inválida.', 400);
      const alg = Number(b.alg);
      if (alg !== -7 && alg !== -257) return erro('Este aparelho usa um tipo de chave não suportado.', 400);
      const chave = b64uParaBytes(b.chave);
      // garante que a chave é válida antes de guardar
      await crypto.subtle.importKey('spki', chave, alg === -7 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      await env.DB.prepare('INSERT OR REPLACE INTO credenciais (id, pessoa_id, chave, alg, criado) VALUES (?, ?, ?, ?, ?)')
        .bind(texto(b.credId, 400), eu, chave, alg, agora()).run();
      return json({ ok: true });
    }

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

    if (rota === 'pessoas' && m === 'PUT' && id === eu) {
      const b = await req.json();
      const nome = texto(b.nome, 40);
      if (!nome) return erro('Digite seu nome.');
      await env.DB.prepare('UPDATE pessoas SET nome = ?, foto = ? WHERE id = ?').bind(nome, idValido(b.foto) ? b.foto : null, eu).run();
      if (typeof b.novaSenha === 'string' && b.novaSenha) {
        if (b.novaSenha.length < 6 || b.novaSenha.length > 100) return erro('A nova senha precisa ter pelo menos 6 caracteres.');
        const sal = novoId(16);
        await env.DB.prepare('UPDATE pessoas SET senha_hash = ?, senha_sal = ? WHERE id = ?').bind(await hashSenha(b.novaSenha, sal), sal, eu).run();
      }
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
