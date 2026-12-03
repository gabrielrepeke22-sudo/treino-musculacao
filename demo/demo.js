// Modo demonstração do Maromba do Biel.
// Substitui a API do Cloudflare por um "banco" guardado no próprio navegador,
// com pessoas, academias e treinos de exemplo. Não vai para o site de verdade.
(function () {
  const CHAVE = 'mb-demo-v3';
  const SENHA = 'maromba2026';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const svg = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);

  // ---------- imagens de exemplo (desenhadas, sem fotos reais) ----------
  const CORES = [['#d63a24', '#7a1d10'], ['#1f6feb', '#0b2f6b'], ['#2f9e6a', '#0f4a30'], ['#c2410c', '#5c1d05'], ['#7c3aed', '#33106e'], ['#0e7490', '#083344'], ['#be185d', '#500724'], ['#a16207', '#422006']];
  function avatarSvg(nome, i) {
    const [a, b] = CORES[i % CORES.length];
    const ini = nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
    return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="48" r="22" fill="#fff" opacity=".25"/><path d="M18 120c4-26 22-38 42-38s38 12 42 38z" fill="#fff" opacity=".25"/><text x="60" y="72" font-family="Arial,sans-serif" font-weight="700" font-size="40" fill="#fff" text-anchor="middle">${ini}</text></svg>`);
  }
  function academiaSvg(nome, i) {
    const [a, b] = CORES[(i * 3 + 1) % CORES.length];
    return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#2a2d31"/><rect y="200" width="400" height="100" fill="#1c1e21"/><rect x="0" y="0" width="400" height="200" fill="${b}" opacity=".55"/>
      <g fill="#fff" opacity=".08"><rect x="20" y="30" width="80" height="120"/><rect x="300" y="30" width="80" height="120"/></g>
      <g stroke="#9aa0a6" stroke-width="6"><line x1="60" y1="120" x2="60" y2="210"/><line x1="150" y1="120" x2="150" y2="210"/><line x1="40" y1="150" x2="170" y2="150"/></g>
      <g fill="${a}"><rect x="30" y="128" width="14" height="44" rx="3"/><rect x="166" y="128" width="14" height="44" rx="3"/></g>
      <rect x="230" y="160" width="120" height="16" rx="6" fill="#55595e"/><rect x="250" y="176" width="10" height="34" fill="#55595e"/><rect x="320" y="176" width="10" height="34" fill="#55595e"/>
      <g fill="#6b7075"><circle cx="240" cy="230" r="10"/><circle cx="270" cy="230" r="10"/><circle cx="300" cy="230" r="10"/></g>
      <rect x="0" y="252" width="400" height="48" fill="#000" opacity=".45"/><text x="16" y="284" font-family="Arial,sans-serif" font-weight="700" font-size="22" fill="#fff">${nome.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`);
  }
  function fotoTreinoSvg(i) {
    const [a, b] = CORES[(i + 2) % CORES.length];
    return svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><g fill="#fff" opacity=".9"><rect x="60" y="140" width="180" height="16" rx="6"/><rect x="40" y="110" width="26" height="76" rx="6"/><rect x="234" y="110" width="26" height="76" rx="6"/></g><text x="150" y="250" font-family="Arial,sans-serif" font-weight="700" font-size="26" fill="#fff" text-anchor="middle">TÁ PAGO 💪</text></svg>`);
  }

  // ---------- dados de exemplo ----------
  const NOMES = ['Victor Freire', 'Gabriel Repeke', 'Isa Mota', 'Ana Tiburcio', 'Luca Rossi', 'Victoria Cavenhaghi', 'Pedrinho', 'Mari Rosa'];
  const ACADEMIAS = ['Entreverdes', 'Smart Fit Centro', 'Academia do Condomínio'];
  const MAQUINAS = [['Supino sentado', 26], ['Leg Press 45', 100], ['Puxada frente', 40], ['Cadeira extensora', 35], ['Rosca direta', 12], ['Desenvolvimento', 20], ['Remada baixa', 40], ['Cadeira flexora', 30], ['Tríceps polia', 20], ['Panturrilha', 50], ['Agachamento smith', 40], ['Crucifixo máquina', 25]];

  function semear() {
    let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const fotos = {}; const pessoas = []; const academias = []; const treinos = [];
    NOMES.forEach((nome, i) => {
      const f = 'av' + i; fotos[f] = avatarSvg(nome, i);
      pessoas.push({ id: 'p' + i, nome, foto: f, login: nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, ''), senha: '123456', criado: '2026-10-01T12:00:00Z' });
    });
    ACADEMIAS.forEach((nome, i) => {
      const f = 'ac' + i; fotos[f] = academiaSvg(nome, i);
      academias.push({ id: 'a' + i, nome, foto: f, pessoa_id: 'p1', criado: '2026-10-01T12:00:00Z' });
    });
    const hoje = new Date();
    pessoas.forEach((p, pi) => {
      const ritmo = 0.25 + rnd() * 0.5;           // chance de treinar num dia
      const forca = 0.7 + rnd() * 0.8;            // multiplicador de carga
      const casa = academias[pi % academias.length];
      for (let d = 40; d >= 0; d--) {
        if (rnd() > ritmo) continue;
        const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - d);
        const manha = rnd() < 0.35;
        const ini = new Date(dia); ini.setHours(manha ? 6 : 18, Math.floor(rnd() * 60) + (manha ? 0 : 30 * Math.floor(rnd() * 3)), 0);
        if (ini > hoje) continue;
        let t = ini.getTime() + 4 * 60e3;
        const maquinas = [];
        const n = 4 + Math.floor(rnd() * 3);
        const usadas = new Set();
        for (let k = 0; k < n; k++) {
          let mq; do { mq = pick(MAQUINAS); } while (usadas.has(mq[0])); usadas.add(mq[0]);
          const evolucao = 1 + Math.floor((40 - d) / 13) * 0.06;
          const base = Math.round(mq[1] * forca * evolucao / 2.5) * 2.5;
          const m = { nome: mq[0], inicio: new Date(t).toISOString(), fim: null, series: [] };
          for (let s = 0; s < 3; s++) {
            t += (60 + rnd() * 90) * 1000;
            m.series.push({ carga: base, reps: 12 - s * 2 + Math.floor(rnd() * 2), hora: new Date(t).toISOString() });
          }
          m.fim = new Date(t).toISOString(); t += (90 + rnd() * 120) * 1000;
          maquinas.push(m);
        }
        const emAndamento = d === 0 && pi === 3 && t > hoje.getTime() - 3 * 3600e3;
        const fs = [];
        if (rnd() < 0.18) { const f = 'ft' + treinos.length; fotos[f] = fotoTreinoSvg(treinos.length); fs.push(f); }
        const g = rnd() < 0.8 ? casa : pick(academias);
        treinos.push({ id: 'd' + pi + '-' + d, pessoa_id: p.id, academia_id: g.id, local: g.nome, data: ymd(dia), inicio: ini.toISOString(), fim: emAndamento || d === 0 && t > hoje.getTime() ? null : new Date(t).toISOString(), maquinas, fotos: fs, atualizado: new Date().toISOString() });
      }
    });
    return { pessoas, academias, treinos, fotos, sessoes: {} };
  }

  let banco;
  try { banco = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { banco = null; }
  if (!banco) banco = semear();
  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(banco)); }
    catch (e) { const er = new Error('Espaço do modo demonstração cheio. Toque em "Recomeçar demo".'); er.status = 507; throw er; }
  }

  function falha(msg, status) { const e = new Error(msg); e.status = status; return e; }
  const atrasar = v => new Promise(r => setTimeout(() => r(v), 120));
  function paraDataUrl(blob) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(blob), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 700 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        res(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => { URL.revokeObjectURL(u); rej(falha('Imagem inválida.', 400)); };
      img.src = u;
    });
  }

  window.marombaFoto = id => banco.fotos[id] || '';
  function novaSessao(pid) { const t = 's' + novoId(); banco.sessoes[t] = pid; salvar(); return { id: pid, sessao: t }; }
  window.marombaApi = async function (metodo, rota, corpo, cred) {
    const [r, id] = rota.split('/');
    if (r === 'senha') { if (cred.senhaGrupo !== SENHA) throw falha('Senha do grupo incorreta.', 401); return atrasar({ ok: true }); }
    if (r === 'pessoas' && metodo === 'POST') {
      if (cred.senhaGrupo !== SENHA) throw falha('Senha do grupo incorreta.', 401);
      const nome = (corpo.nome || '').trim().slice(0, 40), login = (corpo.login || '').trim().toLowerCase();
      if (!nome) throw falha('Digite seu nome.', 400);
      if (!/^[a-z0-9._]{3,20}$/.test(login)) throw falha('Usuário: 3 a 20 letras minúsculas, números, ponto ou _.', 400);
      if ((corpo.senha || '').length < 6) throw falha('A senha precisa ter pelo menos 6 caracteres.', 400);
      if (banco.pessoas.some(p => p.login === login)) throw falha('Esse usuário já existe. Escolha outro.', 400);
      const p = { id: 'p' + novoId(), nome, foto: corpo.foto || null, login, senha: corpo.senha, criado: new Date().toISOString() };
      banco.pessoas.push(p); return atrasar(novaSessao(p.id));
    }
    if (r === 'login') {
      const p = banco.pessoas.find(x => x.login === (corpo.login || '').toLowerCase() && x.senha === corpo.senha);
      if (!p) throw falha('Usuário ou senha incorretos.', 401);
      return atrasar(novaSessao(p.id));
    }
    if (r === 'fotos' && metodo === 'POST') {
      if (!banco.sessoes[cred.sessao] && cred.senhaGrupo !== SENHA) throw falha('Entre para enviar fotos.', 401);
      const fid = 'up' + novoId(); banco.fotos[fid] = await paraDataUrl(corpo); salvar(); return { id: fid };
    }
    const euId = banco.sessoes[cred.sessao], eu = banco.pessoas.find(p => p.id === euId);
    if (!eu) throw falha('Sua sessão acabou. Entre de novo.', 401);
    if (r === 'sair') { delete banco.sessoes[cred.sessao]; salvar(); return { ok: true }; }
    if (r === 'eu') return { id: eu.id, nome: eu.nome, foto: eu.foto, login: eu.login };
    if (r === 'estado') {
      return atrasar(JSON.parse(JSON.stringify({
        pessoas: banco.pessoas.map(({ senha, login, ...p }) => p),
        academias: banco.academias.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
        treinos: banco.treinos.slice().sort((a, b) => b.inicio.localeCompare(a.inicio)),
      })));
    }
    if (r === 'pessoas' && metodo === 'PUT') {
      eu.nome = (corpo.nome || '').trim().slice(0, 40) || eu.nome; eu.foto = corpo.foto || null;
      if (corpo.novaSenha) { if (corpo.novaSenha.length < 6) throw falha('A nova senha precisa ter pelo menos 6 caracteres.', 400); eu.senha = corpo.novaSenha; }
      salvar(); return { ok: true };
    }
    if (r === 'academias' && metodo === 'POST') {
      const nome = (corpo.nome || '').trim().slice(0, 60); if (!nome) throw falha('Digite o nome da academia.', 400);
      if (banco.academias.some(a => a.nome.toLowerCase() === nome.toLowerCase())) throw falha('Essa academia já está cadastrada.', 400);
      const a = { id: 'a' + novoId(), nome, foto: corpo.foto || null, pessoa_id: eu.id, criado: new Date().toISOString() };
      banco.academias.push(a); salvar(); return { id: a.id };
    }
    if (r === 'academias' && metodo === 'PUT') {
      const a = banco.academias.find(x => x.id === id && x.pessoa_id === eu.id); if (!a) throw falha('Só quem cadastrou pode trocar a foto.', 403);
      a.foto = corpo.foto || null; salvar(); return { ok: true };
    }
    if (r === 'treinos' && metodo === 'PUT') {
      const i = banco.treinos.findIndex(t => t.id === id);
      if (i >= 0 && banco.treinos[i].pessoa_id !== eu.id) throw falha('Esse treino é de outra pessoa.', 403);
      const t = { id, pessoa_id: eu.id, academia_id: corpo.academia || null, local: corpo.local || '', data: corpo.data, inicio: corpo.inicio, fim: corpo.fim || null, maquinas: corpo.maquinas || [], fotos: corpo.fotos || [], atualizado: new Date().toISOString() };
      if (i >= 0) banco.treinos[i] = t; else banco.treinos.push(t);
      salvar(); return { ok: true };
    }
    if (r === 'treinos' && metodo === 'DELETE') { banco.treinos = banco.treinos.filter(t => !(t.id === id && t.pessoa_id === eu.id)); salvar(); return { ok: true }; }
    throw falha('Rota não encontrada.', 404);
  };

  // Face ID simulado (o de verdade só funciona no site publicado)
  window.marombaFace = {
    ativar: async () => {
      const s = localStorage.getItem('mb-sessao'); const pid = banco.sessoes[s]; if (!pid) throw falha('Entre primeiro.', 401);
      banco.faceDe = pid; salvar(); return { ok: true };
    },
    entrar: async () => {
      await new Promise(r => setTimeout(r, 700));
      if (!banco.faceDe) throw falha('Nenhum Face ID ativado neste aparelho ainda.', 401);
      return novaSessao(banco.faceDe);
    },
  };

  // ---------- faixa do modo demonstração ----------
  function entrarComo(i) {
    const s = novaSessao('p' + i);
    try { localStorage.setItem('mb-sessao', s.sessao); localStorage.setItem('mb-id', s.id); } catch (e) { }
    location.reload();
  }
  function recomecar() {
    try { ['mb-sessao', 'mb-id', 'mb-face', 'mb-desc', 'treino-gym', CHAVE].forEach(k => localStorage.removeItem(k)); } catch (e) { }
    location.reload();
  }
  document.addEventListener('DOMContentLoaded', () => {
    const f = document.createElement('div');
    f.style.cssText = 'background:#17191b;color:#f2f1ee;font:14px/1.35 Barlow,system-ui,sans-serif;padding:8px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;text-align:center';
    const t = document.createElement('span'); t.textContent = 'Modo demonstração · dados salvos só neste aparelho · senha do grupo: ' + SENHA + ' · exemplo de login: gabriel.repeke / 123456 · Face ID simulado';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Recomeçar demo';
    b.style.cssText = 'min-height:32px;padding:0 10px;font-size:13px;background:#333;border:1px solid #555';
    let conf = false; b.onclick = () => { if (!conf) { conf = true; b.textContent = 'Toque de novo para apagar tudo'; return; } recomecar(); };
    f.append(t, b); document.body.prepend(f);
    // Atalho no convite: entrar como o Gabriel
    const conv = document.getElementById('botoesConv');
    if (conv) {
      const d = document.createElement('div');
      const e = document.createElement('button'); e.type = 'button'; e.className = 'ghost'; e.textContent = 'Demo: entrar como Gabriel Repeke';
      e.style.cssText = 'min-width:220px;margin-top:8px'; e.onclick = () => entrarComo(1);
      d.append(e); conv.append(d);
    }
  });
})();
