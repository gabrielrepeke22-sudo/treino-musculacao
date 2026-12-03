// API do Bora Treinar — Cloudflare Pages Functions + D1
// Variável no Cloudflare: DB (binding do banco D1). Não precisa de segredo.
// - Qualquer pessoa cria conta (usuário + senha) e pode entrar com Face ID / digital (passkey).
// - Grupos: entra quem tem o link de convite E é aprovado pelo dono do grupo.
// - Treinos só aparecem para a própria pessoa e para quem está num grupo com ela.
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

const MUSCULOS = ['peito', 'ombros', 'biceps', 'triceps', 'antebraco', 'abdomen', 'costas', 'trapezio', 'lombar', 'gluteos', 'quadriceps', 'posterior', 'adutores', 'panturrilha'];
const limparMusculos = l => (Array.isArray(l) ? [...new Set(l.filter(x => MUSCULOS.includes(x)))] : []);
const ESPORTES_TODOS = ['musculacao', 'futebol', 'corrida', 'tenis', 'volei', 'luta'];
const limparEsportes = l => (Array.isArray(l) ? [...new Set(l.filter(x => ESPORTES_TODOS.includes(x)))] : []);
const chaveExercicio = n => texto(n, 80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
function limparMaquinas(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 60).map(m => ({
    nome: texto(m && m.nome, 80) || 'Máquina',
    foto: m && idValido(m.foto) ? m.foto : null,
    musculos: limparMusculos(m && m.musculos),
    inicio: texto(m && m.inicio, 40),
    fim: m && m.fim ? texto(m.fim, 40) : null,
    series: Array.isArray(m && m.series) ? m.series.slice(0, 50).map(s => ({
      carga: Math.max(0, Math.min(2000, Number(s && s.carga) || 0)),
      reps: Math.max(0, Math.min(1000, parseInt(s && s.reps, 10) || 0)),
      hora: texto(s && s.hora, 40),
    })) : [],
  }));
}
const ESPORTES = ['musculacao', 'futebol', 'corrida', 'tenis', 'volei', 'luta'];
function limparDados(d) {
  d = d && typeof d === 'object' ? d : {};
  const n = (v, max) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? Math.min(max, Math.round(x * 100) / 100) : undefined; };
  const out = {
    km: n(d.km, 500), gols: n(d.gols, 99), assist: n(d.assist, 99), rounds: n(d.rounds, 99),
    resultado: ['v', 'e', 'd'].includes(d.resultado) ? d.resultado : undefined,
    placar: texto(d.placar, 40) || undefined, adversario: texto(d.adversario, 60) || undefined,
    modalidade: texto(d.modalidade, 40) || undefined, tipo: texto(d.tipo, 30) || undefined, obs: texto(d.obs, 300) || undefined,
  };
  for (const k in out) if (out[k] === undefined) delete out[k];
  return out;
}
const limparFotos = l => (Array.isArray(l) ? l.filter(idValido).slice(0, 20) : []);

const codigoConvite = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(8))].map(b => a[b % a.length]).join(''); };
const TIPOS_GRUPO = ['competicao', 'projeto'];
async function papelEm(env, grupoId, pessoaId) {
  if (!idValido(grupoId)) return null;
  return env.DB.prepare('SELECT papel, status FROM membros WHERE grupo_id = ? AND pessoa_id = ?').bind(grupoId, pessoaId).first();
}
const corpo = async req => { try { return await req.json(); } catch (e) { return {}; } };

export async function onRequest({ request: req, env, params }) {
  const [rota, id, sub, subId] = params.path || [];
  const m = req.method;
  const url = new URL(req.url);
  const origem = url.origin, rpId = url.hostname;
  const ip = req.headers.get('cf-connecting-ip') || 'local';

  try {
    // ===================== sem login =====================
    // Fotos podem ser lidas sem login (ids aleatórios, impossíveis de adivinhar)
    if (rota === 'fotos' && m === 'GET' && idValido(id)) {
      const f = await env.DB.prepare('SELECT tipo, bytes FROM fotos WHERE id = ?').bind(id).first();
      if (!f) return new Response('não encontrada', { status: 404 });
      return new Response(new Uint8Array(f.bytes), { headers: { 'content-type': f.tipo, 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    // Prévia de um convite (nome e foto do grupo), para mostrar antes do cadastro
    if (rota === 'convite' && m === 'GET' && id) {
      const g = await env.DB.prepare(`SELECT g.id, g.nome, g.foto, g.tipo, g.descricao,
          (SELECT count(*) FROM membros WHERE grupo_id = g.id AND status = 'ativo') AS membros
        FROM grupos g WHERE g.codigo = ?`).bind(texto(id, 20).toUpperCase()).first();
      return g ? json({ grupo: g }) : erro('Convite inválido ou expirado.', 404);
    }

    // Cadastro
    if (rota === 'pessoas' && m === 'POST' && !id) {
      if (await bloqueado(env, 'cad:' + ip, 15)) return erro('Muitos cadastros seguidos. Tente mais tarde.', 429);
      const b = await corpo(req);
      const nome = texto(b.nome, 40), login = texto(b.login, 20).toLowerCase(), senha = typeof b.senha === 'string' ? b.senha : '';
      if (!nome) return erro('Digite seu nome.');
      if (!loginValido(login)) return erro('Usuário: 3 a 20 letras minúsculas, números, ponto ou _.');
      if (senha.length < 6 || senha.length > 100) return erro('A senha precisa ter pelo menos 6 caracteres.');
      if (await env.DB.prepare('SELECT 1 FROM pessoas WHERE login = ?').bind(login).first()) return erro('Esse usuário já existe. Escolha outro.');
      await contarFalha(env, 'cad:' + ip);
      const pid = novoId(8), sal = novoId(16);
      await env.DB.prepare('INSERT INTO pessoas (id, nome, foto, login, senha_hash, senha_sal, criado) VALUES (?, ?, NULL, ?, ?, ?, ?)')
        .bind(pid, nome, login, await hashSenha(senha, sal), sal, agora()).run();
      return json({ id: pid, sessao: await criarSessao(env, pid) });
    }

    // Login com usuário e senha
    if (rota === 'login' && m === 'POST') {
      const b = await corpo(req);
      const login = texto(b.login, 20).toLowerCase(), senha = typeof b.senha === 'string' ? b.senha : '';
      if (await bloqueado(env, 'login:' + login, 10) || await bloqueado(env, 'ip:' + ip, 30)) return erro('Muitas tentativas. Tente de novo em uma hora.', 429);
      const p = await env.DB.prepare('SELECT id, senha_hash, senha_sal FROM pessoas WHERE login = ?').bind(login).first();
      if (!p || !iguais(p.senha_hash, await hashSenha(senha, p.senha_sal))) {
        await contarFalha(env, 'login:' + login); await contarFalha(env, 'ip:' + ip);
        return erro('Usuário ou senha incorretos.', 401);
      }
      return json({ id: p.id, sessao: await criarSessao(env, p.id) });
    }

    // Login com Face ID: 1) pedir desafio  2) enviar assinatura
    if (rota === 'passkey' && id === 'desafio' && m === 'GET') return json({ ...(await novoDesafio(env)), rpId });
    if (rota === 'passkey' && id === 'entrar' && m === 'POST') {
      const b = await corpo(req);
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

    // ===================== com login =====================
    const eu = await quemE(req, env);
    if (!eu) return erro('Sua sessão acabou. Entre de novo.', 401);

    if (rota === 'sair' && m === 'POST') {
      await env.DB.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha(req.headers.get('x-sessao'))).run();
      return json({ ok: true });
    }

    if (rota === 'fotos' && m === 'POST') {
      if (await bloqueado(env, 'foto:' + eu, 120)) return erro('Muitas fotos em pouco tempo. Tente mais tarde.', 429);
      const tipo = (req.headers.get('content-type') || '').split(';')[0];
      if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return erro('Envie uma imagem JPG, PNG ou WebP.');
      const bytes = await req.arrayBuffer();
      if (bytes.byteLength > 900 * 1024) return erro('Foto grande demais.');
      await contarFalha(env, 'foto:' + eu);
      const fid = novoId();
      await env.DB.prepare('INSERT INTO fotos (id, tipo, bytes, pessoa_id, criado) VALUES (?, ?, ?, ?, ?)').bind(fid, tipo, bytes, eu, agora()).run();
      return json({ id: fid });
    }

    if (rota === 'eu' && m === 'GET') {
      const p = await env.DB.prepare('SELECT id, nome, foto, login FROM pessoas WHERE id = ?').bind(eu).first();
      const n = await env.DB.prepare('SELECT count(*) AS n FROM credenciais WHERE pessoa_id = ?').bind(eu).first();
      return json({ ...p, passkeys: n.n });
    }

    if (rota === 'pessoas' && m === 'PUT' && id === eu) {
      const b = await corpo(req);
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

    // Ativar Face ID: 1) pedir desafio  2) enviar a chave pública gerada pelo celular
    if (rota === 'passkey' && id === 'novo' && m === 'GET') {
      const p = await env.DB.prepare('SELECT login, nome FROM pessoas WHERE id = ?').bind(eu).first();
      return json({ ...(await novoDesafio(env)), rpId, usuario: { id: bytesParaB64u(new TextEncoder().encode(eu)), login: p.login, nome: p.nome } });
    }
    if (rota === 'passkey' && id === 'novo' && m === 'POST') {
      const b = await corpo(req);
      const desafio = await usarDesafio(env, b.desafio);
      if (!desafio) return erro('Tempo esgotado. Tente de novo.', 400);
      if (!conferirClientData(b64uParaBytes(b.clientDataJSON), 'webauthn.create', desafio, origem)) return erro('Verificação inválida.', 400);
      const alg = Number(b.alg);
      if (alg !== -7 && alg !== -257) return erro('Este aparelho usa um tipo de chave não suportado.', 400);
      const chave = b64uParaBytes(b.chave);
      await crypto.subtle.importKey('spki', chave, alg === -7 ? { name: 'ECDSA', namedCurve: 'P-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      await env.DB.prepare('INSERT OR REPLACE INTO credenciais (id, pessoa_id, chave, alg, criado) VALUES (?, ?, ?, ?, ?)')
        .bind(texto(b.credId, 400), eu, chave, alg, agora()).run();
      return json({ ok: true });
    }

    // ---------- grupos ----------
    if (rota === 'grupos' && m === 'GET' && !id) {
      const gs = (await env.DB.prepare(`SELECT g.id, g.nome, g.descricao, g.foto, g.tipo, g.dono_id, g.codigo, g.criado, me.papel, me.status
        FROM membros me JOIN grupos g ON g.id = me.grupo_id WHERE me.pessoa_id = ? ORDER BY g.nome`).bind(eu).all()).results;
      const ids = gs.filter(g => g.status === 'ativo').map(g => g.id);
      let ms = [];
      if (ids.length) ms = (await env.DB.prepare(`SELECT mb.grupo_id, mb.pessoa_id, mb.papel, mb.status, p.nome, p.foto
        FROM membros mb JOIN pessoas p ON p.id = mb.pessoa_id WHERE mb.grupo_id IN (${ids.map(() => '?').join(',')}) ORDER BY mb.criado`).bind(...ids).all()).results;
      return json({ grupos: gs.map(g => {
        const dono = g.papel === 'dono', ativo = g.status === 'ativo';
        return {
          id: g.id, nome: g.nome, descricao: g.descricao, foto: g.foto, tipo: g.tipo, papel: g.papel, status: g.status,
          codigo: ativo ? g.codigo : null,
          membros: ativo ? ms.filter(x => x.grupo_id === g.id && (x.status === 'ativo' || dono))
            .map(x => ({ id: x.pessoa_id, nome: x.nome, foto: x.foto, papel: x.papel, status: x.status })) : [],
        };
      }) });
    }
    if (rota === 'grupos' && m === 'POST' && !id) {
      const b = await corpo(req);
      const nome = texto(b.nome, 50);
      if (!nome) return erro('Dê um nome ao grupo.');
      const n = await env.DB.prepare("SELECT count(*) AS n FROM membros WHERE pessoa_id = ? AND papel = 'dono'").bind(eu).first();
      if (n.n >= 20) return erro('Você já criou o máximo de 20 grupos.');
      const gid = novoId(8);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO grupos (id, nome, descricao, foto, tipo, dono_id, codigo, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(gid, nome, texto(b.descricao, 200) || null, idValido(b.foto) ? b.foto : null, TIPOS_GRUPO.includes(b.tipo) ? b.tipo : 'competicao', eu, codigoConvite(), agora()),
        env.DB.prepare("INSERT INTO membros (grupo_id, pessoa_id, papel, status, criado) VALUES (?, ?, 'dono', 'ativo', ?)").bind(gid, eu, agora()),
      ]);
      return json({ id: gid });
    }
    if (rota === 'grupos' && id && !sub && (m === 'PUT' || m === 'DELETE')) {
      const pp = await papelEm(env, id, eu);
      if (!pp || pp.papel !== 'dono') return erro('Só o dono do grupo pode fazer isso.', 403);
      if (m === 'DELETE') {
        await env.DB.batch([env.DB.prepare('DELETE FROM membros WHERE grupo_id = ?').bind(id), env.DB.prepare('DELETE FROM grupos WHERE id = ?').bind(id)]);
        return json({ ok: true });
      }
      const b = await corpo(req);
      const nome = texto(b.nome, 50);
      if (!nome) return erro('Dê um nome ao grupo.');
      await env.DB.prepare('UPDATE grupos SET nome = ?, descricao = ?, foto = ?, tipo = ? WHERE id = ?')
        .bind(nome, texto(b.descricao, 200) || null, idValido(b.foto) ? b.foto : null, TIPOS_GRUPO.includes(b.tipo) ? b.tipo : 'competicao', id).run();
      return json({ ok: true });
    }
    if (rota === 'grupos' && id && sub === 'codigo' && m === 'POST') {
      const pp = await papelEm(env, id, eu);
      if (!pp || pp.papel !== 'dono') return erro('Só o dono do grupo pode trocar o link.', 403);
      const codigo = codigoConvite();
      await env.DB.prepare('UPDATE grupos SET codigo = ? WHERE id = ?').bind(codigo, id).run();
      return json({ codigo });
    }
    if (rota === 'grupos' && id && sub === 'sair' && m === 'POST') {
      const pp = await papelEm(env, id, eu);
      if (!pp) return json({ ok: true });
      if (pp.papel === 'dono') return erro('Você é o dono. Para sair, apague o grupo.', 400);
      await env.DB.prepare('DELETE FROM membros WHERE grupo_id = ? AND pessoa_id = ?').bind(id, eu).run();
      return json({ ok: true });
    }
    if (rota === 'grupos' && id && sub === 'membros' && idValido(subId) && m === 'POST') {
      const pp = await papelEm(env, id, eu);
      if (!pp || pp.papel !== 'dono') return erro('Só o dono do grupo pode fazer isso.', 403);
      if (subId === eu) return erro('Você é o dono do grupo.', 400);
      const b = await corpo(req);
      if (b.acao === 'aprovar') await env.DB.prepare("UPDATE membros SET status = 'ativo' WHERE grupo_id = ? AND pessoa_id = ?").bind(id, subId).run();
      else if (b.acao === 'recusar' || b.acao === 'remover') await env.DB.prepare('DELETE FROM membros WHERE grupo_id = ? AND pessoa_id = ?').bind(id, subId).run();
      else return erro('Ação inválida.');
      return json({ ok: true });
    }
    // Pedir para entrar num grupo pelo código do convite
    if (rota === 'convite' && id && sub === 'pedir' && m === 'POST') {
      const g = await env.DB.prepare('SELECT id, nome FROM grupos WHERE codigo = ?').bind(texto(id, 20).toUpperCase()).first();
      if (!g) return erro('Convite inválido ou expirado.', 404);
      const ja = await papelEm(env, g.id, eu);
      if (ja) return json({ grupo: g.id, status: ja.status });
      const pend = await env.DB.prepare("SELECT count(*) AS n FROM membros WHERE grupo_id = ? AND status = 'pendente'").bind(g.id).first();
      if (pend.n >= 50) return erro('Esse grupo tem pedidos demais esperando aprovação.', 429);
      await env.DB.prepare("INSERT INTO membros (grupo_id, pessoa_id, papel, status, criado) VALUES (?, ?, 'membro', 'pendente', ?)").bind(g.id, eu, agora()).run();
      return json({ grupo: g.id, status: 'pendente' });
    }

    // ---------- treinos visíveis: os meus + dos membros ativos do grupo escolhido ----------
    if (rota === 'estado' && m === 'GET') {
      const gid = url.searchParams.get('grupo');
      let pessoasIds = [eu];
      if (gid && gid !== 'eu') {
        const pp = await papelEm(env, gid, eu);
        if (!pp || pp.status !== 'ativo') return erro('Você não faz parte desse grupo.', 403);
        pessoasIds = (await env.DB.prepare("SELECT pessoa_id FROM membros WHERE grupo_id = ? AND status = 'ativo'").bind(gid).all()).results.map(r => r.pessoa_id);
      }
      const q = pessoasIds.map(() => '?').join(',');
      const desde = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
      const [p, t] = await env.DB.batch([
        env.DB.prepare(`SELECT id, nome, foto FROM pessoas WHERE id IN (${q})`).bind(...pessoasIds),
        env.DB.prepare(`SELECT * FROM treinos WHERE pessoa_id IN (${q}) AND data >= ? ORDER BY inicio DESC LIMIT 3000`).bind(...pessoasIds, desde),
      ]);
      return json({
        pessoas: p.results,
        treinos: t.results.map(r => ({ ...r, maquinas: JSON.parse(r.maquinas || '[]'), fotos: JSON.parse(r.fotos || '[]'), dados: JSON.parse(r.dados || '{}') })),
      });
    }

    // ---------- locais (de cada pessoa) ----------
    if (rota === 'locais' && m === 'GET') {
      return json({ locais: (await env.DB.prepare('SELECT id, nome, foto, esportes, criado FROM academias WHERE pessoa_id = ? ORDER BY nome').bind(eu).all()).results.map(l => ({ ...l, esportes: JSON.parse(l.esportes || '[]') })) });
    }
    if (rota === 'locais' && m === 'POST' && !id) {
      const b = await corpo(req);
      const nome = texto(b.nome, 60);
      if (!nome) return erro('Digite o nome do local.');
      if (await env.DB.prepare('SELECT 1 FROM academias WHERE pessoa_id = ? AND lower(nome) = lower(?)').bind(eu, nome).first()) return erro('Você já cadastrou esse local.');
      const esportes = limparEsportes(b.esportes);
      if (!esportes.length) return erro('Escolha pelo menos um esporte para esse local.');
      const aid = novoId(8);
      await env.DB.prepare('INSERT INTO academias (id, nome, foto, pessoa_id, esportes, criado) VALUES (?, ?, ?, ?, ?, ?)').bind(aid, nome, idValido(b.foto) ? b.foto : null, eu, JSON.stringify(esportes), agora()).run();
      return json({ id: aid });
    }
    if (rota === 'locais' && idValido(id) && (m === 'PUT' || m === 'DELETE')) {
      if (m === 'DELETE') { await env.DB.prepare('DELETE FROM academias WHERE id = ? AND pessoa_id = ?').bind(id, eu).run(); return json({ ok: true }); }
      const b = await corpo(req);
      const atual = await env.DB.prepare('SELECT foto, esportes FROM academias WHERE id = ? AND pessoa_id = ?').bind(id, eu).first();
      if (!atual) return erro('Local não encontrado.', 404);
      const foto = 'foto' in b ? (idValido(b.foto) ? b.foto : null) : atual.foto;
      const esportes = 'esportes' in b ? limparEsportes(b.esportes) : JSON.parse(atual.esportes || '[]');
      if (!esportes.length) return erro('O local precisa servir para pelo menos um esporte.');
      const r = await env.DB.prepare('UPDATE academias SET foto = ?, esportes = ? WHERE id = ? AND pessoa_id = ?').bind(foto, JSON.stringify(esportes), id, eu).run();
      return r.meta.changes ? json({ ok: true }) : erro('Local não encontrado.', 404);
    }

    // ---------- catálogo de exercícios (foto do aparelho e músculos) ----------
    if (rota === 'exercicios' && m === 'GET') {
      const r = (await env.DB.prepare('SELECT chave, nome, foto, musculos FROM exercicios WHERE pessoa_id = ? ORDER BY nome').bind(eu).all()).results;
      return json({ exercicios: r.map(x => ({ ...x, musculos: JSON.parse(x.musculos || '[]') })) });
    }
    if (rota === 'exercicios' && m === 'PUT') {
      const b = await corpo(req);
      const nome = texto(b.nome, 80), chave = chaveExercicio(nome);
      if (!chave) return erro('Nome do exercício inválido.');
      await env.DB.prepare(`INSERT INTO exercicios (pessoa_id, chave, nome, foto, musculos, atualizado) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(pessoa_id, chave) DO UPDATE SET nome = excluded.nome, foto = excluded.foto, musculos = excluded.musculos, atualizado = excluded.atualizado`)
        .bind(eu, chave, nome, idValido(b.foto) ? b.foto : null, JSON.stringify(limparMusculos(b.musculos)), agora()).run();
      return json({ ok: true, chave });
    }

    // ---------- treinos ----------
    if (rota === 'treinos' && m === 'PUT' && idValido(id)) {
      const b = await corpo(req);
      const dono = await env.DB.prepare('SELECT pessoa_id FROM treinos WHERE id = ?').bind(id).first();
      if (dono && dono.pessoa_id !== eu) return erro('Esse treino é de outra pessoa.', 403);
      const data = /^\d{4}-\d{2}-\d{2}$/.test(b.data) ? b.data : agora().slice(0, 10);
      const esporte = ESPORTES.includes(b.esporte) ? b.esporte : 'musculacao';
      await env.DB.prepare(`INSERT INTO treinos (id, pessoa_id, academia_id, local, data, inicio, fim, maquinas, fotos, esporte, dados, atualizado)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET academia_id = excluded.academia_id, local = excluded.local, data = excluded.data,
          inicio = excluded.inicio, fim = excluded.fim, maquinas = excluded.maquinas, fotos = excluded.fotos,
          esporte = excluded.esporte, dados = excluded.dados, atualizado = excluded.atualizado`)
        .bind(id, eu, idValido(b.academia) ? b.academia : null, texto(b.local, 60), data, texto(b.inicio, 40) || agora(),
          b.fim ? texto(b.fim, 40) : null, JSON.stringify(esporte === 'musculacao' ? limparMaquinas(b.maquinas) : []), JSON.stringify(limparFotos(b.fotos)),
          esporte, JSON.stringify(limparDados(b.dados)), agora())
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
