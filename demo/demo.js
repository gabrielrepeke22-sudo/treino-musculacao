// Modo demonstração do Bora Treinar.
// Substitui a API do Cloudflare por um "banco" guardado no próprio navegador,
// com pessoas, grupos, locais e treinos de exemplo. Não vai para o site de verdade.
(function () {
  const CHAVE = 'bt-demo-v2';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const svg = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const codigo = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 8; i++) c += a[Math.floor(Math.random() * a.length)]; return c; };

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
  const NOMES = ['Victor Freire', 'Gabriel Repeke', 'Isa Mota', 'Ana Tiburcio', 'Luca Rossi', 'Victoria Cavenhaghi', 'Pedrinho', 'Mari Rosa', 'Rafa Lima'];
  const LOCAIS_GABRIEL = [['Entreverdes', ['musculacao']], ['Smart Fit Centro', ['musculacao', 'corrida']], ['Academia do Condomínio', ['musculacao']], ['Parque da Cidade', ['corrida']], ['Arena Society', ['futebol']]];
  const OUTROS_LOCAIS = { futebol: 'Arena Society', corrida: 'Parque da Cidade', tenis: 'Clube de Tênis', volei: 'Quadra da Praia', luta: 'Academia de Luta' };
  const MAQUINAS = [['Supino sentado', 26], ['Leg Press 45', 100], ['Puxada frente', 40], ['Cadeira extensora', 35], ['Rosca direta', 12], ['Desenvolvimento', 20], ['Remada baixa', 40], ['Cadeira flexora', 30], ['Tríceps polia', 20], ['Panturrilha', 50], ['Agachamento smith', 40], ['Crucifixo máquina', 25]];
  // esporte extra de cada pessoa: [esporte, vezes por semana]
  const EXTRA = { 0: ['futebol', 1.2], 1: ['corrida', 0.8], 2: ['corrida', 2], 3: ['tenis', 1.3], 4: ['luta', 2], 5: ['volei', 1.5], 6: ['futebol', 1.5], 7: ['corrida', 1.5] };
  const login = nome => nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

  function semear() {
    let x = 11; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const pick = a => a[Math.floor(rnd() * a.length)];
    const fotos = {}, pessoas = [], locais = [], treinos = [], membros = [];
    NOMES.forEach((nome, i) => {
      const f = 'av' + i; fotos[f] = avatarSvg(nome, i);
      pessoas.push({ id: 'p' + i, nome, foto: f, login: login(nome), senha: '123456' });
    });
    LOCAIS_GABRIEL.forEach(([nome, esportes], i) => { const f = 'ac' + i; fotos[f] = academiaSvg(nome, i); locais.push({ id: 'a' + i, nome, foto: f, pessoa_id: 'p1', esportes }); });
    const grupos = [
      { id: 'g1', nome: 'Maromba do Biel', descricao: 'Quem treinar mais no mês escolhe o açaí 🍧', foto: null, tipo: 'competicao', dono_id: 'p1', codigo: 'MAROMBA1' },
      { id: 'g2', nome: 'Corrida de domingo', descricao: 'Treinos para a meia maratona', foto: null, tipo: 'projeto', dono_id: 'p2', codigo: 'CORRE123' },
    ];
    fotos.gf1 = academiaSvg('Maromba do Biel', 5); grupos[0].foto = 'gf1';
    for (let i = 0; i < 8; i++) membros.push({ grupo_id: 'g1', pessoa_id: 'p' + i, papel: i === 1 ? 'dono' : 'membro', status: 'ativo' });
    membros.push({ grupo_id: 'g1', pessoa_id: 'p8', papel: 'membro', status: 'pendente' });
    [2, 7, 1, 5].forEach(i => membros.push({ grupo_id: 'g2', pessoa_id: 'p' + i, papel: i === 2 ? 'dono' : 'membro', status: 'ativo' }));

    const hoje = new Date();
    for (let pi = 0; pi < 8; pi++) {
      const ritmo = 0.25 + rnd() * 0.4, forca = 0.7 + rnd() * 0.8, extra = EXTRA[pi];
      const casa = pi === 1 ? locais[0].nome : pick(['Smart Fit Centro', 'Entreverdes', 'Bluefit', 'Academia do Condomínio']);
      for (let d = 40; d >= 0; d--) {
        const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - d);
        let esporte = null;
        if (extra && rnd() < extra[1] / 7) esporte = extra[0]; else if (rnd() < ritmo) esporte = 'musculacao';
        if (!esporte) continue;
        const manha = rnd() < 0.35;
        const ini = new Date(dia); ini.setHours(manha ? 6 : 18, Math.floor(rnd() * 60), 0);
        if (ini > hoje) continue;
        let t = ini.getTime();
        const maquinas = [], dados = {};
        if (esporte === 'musculacao') {
          t += 4 * 60e3;
          const n = 4 + Math.floor(rnd() * 3), usadas = new Set();
          for (let k = 0; k < n; k++) {
            let mq; do { mq = pick(MAQUINAS); } while (usadas.has(mq[0])); usadas.add(mq[0]);
            const base = Math.round(mq[1] * forca * (1 + Math.floor((40 - d) / 13) * 0.06) / 2.5) * 2.5;
            const m = { nome: mq[0], inicio: new Date(t).toISOString(), fim: null, series: [] };
            for (let s2 = 0; s2 < 3; s2++) { t += (60 + rnd() * 90) * 1000; m.series.push({ carga: base, reps: 12 - s2 * 2 + Math.floor(rnd() * 2), hora: new Date(t).toISOString() }); }
            m.fim = new Date(t).toISOString(); t += (90 + rnd() * 120) * 1000; maquinas.push(m);
          }
        } else if (esporte === 'corrida') {
          const km = Math.round((3 + rnd() * 6 + (40 - d) * 0.04) * 10) / 10, pace = 5.2 + rnd() * 1.3 - (40 - d) * 0.008;
          dados.km = km; t += km * pace * 60e3;
        } else if (esporte === 'futebol') {
          t += (60 + rnd() * 40) * 60e3; dados.gols = Math.floor(rnd() * 3.2); if (rnd() < 0.5) dados.assist = Math.floor(rnd() * 3);
          dados.resultado = pick(['v', 'v', 'e', 'd']); const a = 3 + Math.floor(rnd() * 5), b = Math.floor(rnd() * 6); dados.placar = dados.resultado === 'v' ? Math.max(a, b + 1) + ' x ' + Math.min(a, b) : dados.resultado === 'd' ? Math.min(a, b) + ' x ' + Math.max(a, b + 1) : a + ' x ' + a;
        } else if (esporte === 'tenis') {
          t += (60 + rnd() * 50) * 60e3; dados.resultado = rnd() < 0.55 ? 'v' : 'd'; dados.placar = dados.resultado === 'v' ? '6-4 6-3' : '4-6 6-7';
        } else if (esporte === 'volei') {
          t += (70 + rnd() * 40) * 60e3; dados.resultado = rnd() < 0.5 ? 'v' : 'd'; dados.placar = dados.resultado === 'v' ? '3 x 1' : '1 x 3';
        } else if (esporte === 'luta') {
          t += (60 + rnd() * 30) * 60e3; dados.modalidade = 'Jiu-jitsu'; dados.tipo = pick(['Técnica', 'Sparring', 'Sparring']); dados.rounds = 3 + Math.floor(rnd() * 5);
        }
        const fim = t > hoje.getTime() ? null : new Date(t).toISOString();
        const fs = [];
        if (rnd() < 0.14) { const f = 'ft' + treinos.length; fotos[f] = fotoTreinoSvg(treinos.length); fs.push(f); }
        const local = esporte === 'musculacao' ? casa : (pi === 1 && esporte === 'corrida' ? 'Parque da Cidade' : OUTROS_LOCAIS[esporte]);
        const lc = locais.find(l => l.nome === local && pi === 1);
        treinos.push({ id: 'd' + pi + '-' + d, pessoa_id: 'p' + pi, academia_id: lc ? lc.id : null, local, data: ymd(dia), inicio: ini.toISOString(), fim, maquinas, fotos: fs, esporte, dados, atualizado: new Date().toISOString() });
      }
    }
    return { pessoas, locais, treinos, fotos, grupos, membros, exercicios: [], sessoes: {} };
  }

  let banco;
  try { banco = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { banco = null; }
  if (!banco) banco = semear();
  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(banco)); }
    catch (e) { const er = new Error('Espaço do modo demonstração cheio. Toque em "Recomeçar demo".'); er.status = 507; throw er; }
  }
  function falha(msg, status) { const e = new Error(msg); e.status = status; return e; }
  const atrasar = v => new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(v))), 100));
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
  const papel = (g, p) => banco.membros.find(m => m.grupo_id === g && m.pessoa_id === p);
  const pessoaPub = p => ({ id: p.id, nome: p.nome, foto: p.foto });

  window.marombaApi = async function (metodo, rota, corpo, cred) {
    const [caminho, qs] = rota.split('?');
    const [r, id, sub, subId] = caminho.split('/');
    corpo = corpo || {};
    if (r === 'convite' && metodo === 'GET') {
      const g = banco.grupos.find(x => x.codigo === id); if (!g) throw falha('Convite inválido ou expirado.', 404);
      return atrasar({ grupo: { id: g.id, nome: g.nome, foto: g.foto, tipo: g.tipo, descricao: g.descricao, membros: banco.membros.filter(m => m.grupo_id === g.id && m.status === 'ativo').length } });
    }
    if (r === 'pessoas' && metodo === 'POST') {
      const nome = (corpo.nome || '').trim().slice(0, 40), lg = (corpo.login || '').trim().toLowerCase();
      if (!nome) throw falha('Digite seu nome.', 400);
      if (!/^[a-z0-9._]{3,20}$/.test(lg)) throw falha('Usuário: 3 a 20 letras minúsculas, números, ponto ou _.', 400);
      if ((corpo.senha || '').length < 6) throw falha('A senha precisa ter pelo menos 6 caracteres.', 400);
      if (banco.pessoas.some(p => p.login === lg)) throw falha('Esse usuário já existe. Escolha outro.', 400);
      const p = { id: 'p' + novoId(), nome, foto: null, login: lg, senha: corpo.senha };
      banco.pessoas.push(p); return atrasar(novaSessao(p.id));
    }
    if (r === 'login') {
      const p = banco.pessoas.find(x => x.login === (corpo.login || '').toLowerCase() && x.senha === corpo.senha);
      if (!p) throw falha('Usuário ou senha incorretos.', 401);
      return atrasar(novaSessao(p.id));
    }
    const eu = banco.pessoas.find(p => p.id === banco.sessoes[cred.sessao]);
    if (!eu) throw falha('Sua sessão acabou. Entre de novo.', 401);
    if (r === 'sair') { delete banco.sessoes[cred.sessao]; salvar(); return { ok: true }; }
    if (r === 'fotos' && metodo === 'POST') { const fid = 'up' + novoId(); banco.fotos[fid] = await paraDataUrl(corpo); salvar(); return { id: fid }; }
    if (r === 'eu') return atrasar({ id: eu.id, nome: eu.nome, foto: eu.foto, login: eu.login, passkeys: 0 });
    if (r === 'pessoas' && metodo === 'PUT') {
      eu.nome = (corpo.nome || '').trim().slice(0, 40) || eu.nome; eu.foto = corpo.foto || null;
      if (corpo.novaSenha) { if (corpo.novaSenha.length < 6) throw falha('A nova senha precisa ter pelo menos 6 caracteres.', 400); eu.senha = corpo.novaSenha; }
      salvar(); return { ok: true };
    }
    // grupos
    if (r === 'grupos' && metodo === 'GET' && !id) {
      const meus = banco.membros.filter(m => m.pessoa_id === eu.id);
      return atrasar({ grupos: meus.map(mm => {
        const g = banco.grupos.find(x => x.id === mm.grupo_id), ativo = mm.status === 'ativo', dono = mm.papel === 'dono';
        return { id: g.id, nome: g.nome, descricao: g.descricao, foto: g.foto, tipo: g.tipo, papel: mm.papel, status: mm.status, codigo: ativo ? g.codigo : null,
          membros: ativo ? banco.membros.filter(x => x.grupo_id === g.id && (x.status === 'ativo' || dono)).map(x => { const p = banco.pessoas.find(y => y.id === x.pessoa_id); return { ...pessoaPub(p), papel: x.papel, status: x.status }; }) : [] };
      }).filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome)) });
    }
    if (r === 'grupos' && metodo === 'POST' && !id) {
      const nome = (corpo.nome || '').trim().slice(0, 50); if (!nome) throw falha('Dê um nome ao grupo.', 400);
      const g = { id: 'g' + novoId(), nome, descricao: (corpo.descricao || '').slice(0, 200) || null, foto: corpo.foto || null, tipo: corpo.tipo === 'projeto' ? 'projeto' : 'competicao', dono_id: eu.id, codigo: codigo() };
      banco.grupos.push(g); banco.membros.push({ grupo_id: g.id, pessoa_id: eu.id, papel: 'dono', status: 'ativo' }); salvar(); return { id: g.id };
    }
    if (r === 'grupos' && id) {
      const pp = papel(id, eu.id);
      if (sub === 'sair') { if (pp && pp.papel === 'dono') throw falha('Você é o dono. Para sair, apague o grupo.', 400); banco.membros = banco.membros.filter(m => !(m.grupo_id === id && m.pessoa_id === eu.id)); salvar(); return { ok: true }; }
      if (!pp || pp.papel !== 'dono') throw falha('Só o dono do grupo pode fazer isso.', 403);
      if (metodo === 'DELETE' && !sub) { banco.grupos = banco.grupos.filter(g => g.id !== id); banco.membros = banco.membros.filter(m => m.grupo_id !== id); salvar(); return { ok: true }; }
      if (sub === 'codigo') { const g = banco.grupos.find(x => x.id === id); g.codigo = codigo(); salvar(); return { codigo: g.codigo }; }
      if (sub === 'membros') {
        if (corpo.acao === 'aprovar') { const m = papel(id, subId); if (m) m.status = 'ativo'; }
        else banco.membros = banco.membros.filter(m => !(m.grupo_id === id && m.pessoa_id === subId));
        salvar(); return { ok: true };
      }
    }
    if (r === 'convite' && sub === 'pedir') {
      const g = banco.grupos.find(x => x.codigo === id); if (!g) throw falha('Convite inválido ou expirado.', 404);
      const ja = papel(g.id, eu.id); if (ja) return { grupo: g.id, status: ja.status };
      banco.membros.push({ grupo_id: g.id, pessoa_id: eu.id, papel: 'membro', status: 'pendente' }); salvar(); return { grupo: g.id, status: 'pendente' };
    }
    if (r === 'estado') {
      const gid = new URLSearchParams(qs || '').get('grupo');
      let ids = [eu.id];
      if (gid && gid !== 'eu') { const pp = papel(gid, eu.id); if (!pp || pp.status !== 'ativo') throw falha('Você não faz parte desse grupo.', 403); ids = banco.membros.filter(m => m.grupo_id === gid && m.status === 'ativo').map(m => m.pessoa_id); }
      return atrasar({ pessoas: banco.pessoas.filter(p => ids.includes(p.id)).map(pessoaPub), treinos: banco.treinos.filter(t => ids.includes(t.pessoa_id)).sort((a, b) => b.inicio.localeCompare(a.inicio)) });
    }
    // locais
    if (r === 'locais' && metodo === 'GET') return atrasar({ locais: banco.locais.filter(l => l.pessoa_id === eu.id).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) });
    if (r === 'locais' && metodo === 'POST') {
      const nome = (corpo.nome || '').trim().slice(0, 60); if (!nome) throw falha('Digite o nome do local.', 400);
      if (banco.locais.some(l => l.pessoa_id === eu.id && l.nome.toLowerCase() === nome.toLowerCase())) throw falha('Você já cadastrou esse local.', 400);
      const esportes = [...new Set((corpo.esportes || []).filter(e => ['musculacao', 'futebol', 'corrida', 'tenis', 'volei', 'luta'].includes(e)))];
      if (!esportes.length) throw falha('Marque para quais esportes esse local serve.', 400);
      const l = { id: 'a' + novoId(), nome, foto: corpo.foto || null, pessoa_id: eu.id, esportes }; banco.locais.push(l); salvar(); return { id: l.id };
    }
    if (r === 'locais' && metodo === 'PUT') { const l = banco.locais.find(x => x.id === id && x.pessoa_id === eu.id); if (!l) throw falha('Local não encontrado.', 404); if ('foto' in corpo) l.foto = corpo.foto || null; if ('esportes' in corpo && (corpo.esportes || []).length) l.esportes = corpo.esportes; salvar(); return { ok: true }; }
    // catálogo de aparelhos
    if (r === 'exercicios' && metodo === 'GET') return atrasar({ exercicios: (banco.exercicios || []).filter(x => x.pessoa_id === eu.id) });
    if (r === 'exercicios' && metodo === 'PUT') {
      const nome = (corpo.nome || '').trim().slice(0, 60); if (!nome) throw falha('Nome do aparelho vazio.', 400);
      const chave = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
      banco.exercicios = (banco.exercicios || []).filter(x => !(x.pessoa_id === eu.id && x.chave === chave));
      banco.exercicios.push({ pessoa_id: eu.id, chave, nome, foto: corpo.foto || null, musculos: corpo.musculos || [] }); salvar(); return { ok: true };
    }
    if (r === 'locais' && metodo === 'DELETE') { banco.locais = banco.locais.filter(x => !(x.id === id && x.pessoa_id === eu.id)); salvar(); return { ok: true }; }
    // treinos
    if (r === 'treinos' && metodo === 'PUT') {
      const i = banco.treinos.findIndex(t => t.id === id);
      if (i >= 0 && banco.treinos[i].pessoa_id !== eu.id) throw falha('Esse treino é de outra pessoa.', 403);
      const esporte = ['musculacao', 'futebol', 'corrida', 'tenis', 'volei', 'luta'].includes(corpo.esporte) ? corpo.esporte : 'musculacao';
      const t = { id, pessoa_id: eu.id, academia_id: corpo.academia || null, local: corpo.local || '', data: corpo.data, inicio: corpo.inicio, fim: corpo.fim || null, maquinas: esporte === 'musculacao' ? corpo.maquinas || [] : [], fotos: corpo.fotos || [], esporte, dados: corpo.dados || {}, atualizado: new Date().toISOString() };
      if (i >= 0) banco.treinos[i] = t; else banco.treinos.push(t);
      salvar(); return { ok: true };
    }
    if (r === 'treinos' && metodo === 'DELETE') { banco.treinos = banco.treinos.filter(t => !(t.id === id && t.pessoa_id === eu.id)); salvar(); return { ok: true }; }
    throw falha('Rota não encontrada.', 404);
  };

  // Face ID simulado (o de verdade só funciona no site publicado)
  window.marombaFace = {
    ativar: async () => { const pid = banco.sessoes[localStorage.getItem('mb-sessao')]; if (!pid) throw falha('Entre primeiro.', 401); banco.faceDe = pid; salvar(); },
    entrar: async () => { await new Promise(r => setTimeout(r, 700)); if (!banco.faceDe) throw falha('Nenhum Face ID ativado neste aparelho ainda.', 401); return novaSessao(banco.faceDe); },
  };

  // ---------- faixa do modo demonstração ----------
  function entrarComo(i) {
    const s = novaSessao('p' + i);
    try { localStorage.setItem('mb-sessao', s.sessao); localStorage.setItem('mb-id', s.id); localStorage.setItem('bt-escopo', 'g1'); } catch (e) { }
    location.reload();
  }
  function recomecar() {
    try { ['mb-sessao', 'mb-id', 'mb-face', 'mb-desc', 'treino-gym', 'bt-escopo', 'bt-esp', 'bt-convite', CHAVE].forEach(k => localStorage.removeItem(k)); } catch (e) { }
    location.reload();
  }
  document.addEventListener('DOMContentLoaded', () => {
    const f = document.createElement('div');
    f.style.cssText = 'background:#17191b;color:#f2f1ee;font:13px/1.35 Barlow,system-ui,sans-serif;padding:8px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;text-align:center';
    const t = document.createElement('span'); t.textContent = 'Modo demonstração · dados só neste aparelho · login de exemplo: gabriel.repeke / 123456 · código de convite: CORRE123';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Recomeçar demo';
    b.style.cssText = 'min-height:32px;padding:0 10px;font-size:13px;background:#333;border:1px solid #555';
    let conf = false; b.onclick = () => { if (!conf) { conf = true; b.textContent = 'Toque de novo para apagar tudo'; return; } recomecar(); };
    f.append(t, b); document.body.prepend(f);
    const conv = document.getElementById('botoesConv');
    if (conv) {
      const e = document.createElement('button'); e.type = 'button'; e.className = 'ghost'; e.textContent = 'Demo: entrar como Gabriel Repeke';
      e.style.cssText = 'min-width:240px'; e.onclick = () => entrarComo(1); conv.append(e);
    }
  });
})();
