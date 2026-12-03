# Bora Treinar

App para registrar treinos e competir com os amigos:
**musculação, corrida, futebol, tênis, vôlei e luta**.

- Qualquer pessoa cria conta (usuário e senha) e pode entrar com **Face ID / digital** (passkey).
- **Grupos** de competição ou projetos: entra quem recebe o link de convite **e** é aprovado pelo dono.
- Cada treino só aparece para a própria pessoa e para quem está num grupo com ela.
- Feed, ranking da semana/mês por esporte, gráfico de evolução (carga e corrida), cronômetro de descanso, fotos e locais de treino.

Roda no **Cloudflare Pages** (site + API em `functions/`) com banco **D1**.

## Estrutura
- `public/index.html` – o site
- `functions/api/[[path]].js` – a API (`/api/...`)
- `schema.sql` – tabelas do banco D1
- `wrangler.toml` – configuração do Cloudflare
- `demo/` – modo demonstração (`demo/build.sh` gera `demo/dist/demo.html` com dados de exemplo, sem servidor)
- `versao-claude.html` – primeira versão, que rodava como página do Claude

## Como publicar (uma vez só)

No terminal, dentro desta pasta:

```bash
npx wrangler login
npx wrangler d1 create bora-treinar
```

Copie o `database_id` que aparecer e cole no `wrangler.toml` (no lugar de `COLOQUE_AQUI_O_ID_DO_D1`;
se usar outro nome de banco, ajuste `database_name` também). Depois:

```bash
npx wrangler d1 execute bora-treinar --remote --file=schema.sql
npx wrangler pages project create bora-treinar --production-branch main
npx wrangler pages deploy
```

O Face ID só funciona no endereço publicado com HTTPS (ex.: `https://bora-treinar.pages.dev`).
Para publicar de novo depois de mudanças: `npx wrangler pages deploy`.

## Testar no computador

```bash
npx wrangler d1 execute bora-treinar --local --file=schema.sql
npx wrangler pages dev
```
