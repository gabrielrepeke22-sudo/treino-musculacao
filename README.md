# Maromba do Biel

App de treino de musculação: cadastro com nome e foto, academias com foto,
treino com cronômetro (máquina ↵ carga ↵ repetições ↵), fotos do treino,
histórico e ranking da semana e do mês.

Roda no **Cloudflare Pages** (site + API em `functions/`) com banco **D1**.
Qualquer pessoa com o link e a **senha do grupo** consegue se cadastrar. Cada um entra com **usuário e senha** próprios, ou com **Face ID / digital** (passkey) depois de ativar no perfil.

## Estrutura
- `public/index.html` – o site
- `functions/api/[[path]].js` – a API (`/api/...`)
- `schema.sql` – tabelas do banco D1
- `wrangler.toml` – configuração do Cloudflare
- `versao-claude.html` – versão antiga que roda como página do Claude

## Como publicar (uma vez só)

No terminal do VS Code, dentro desta pasta:

```bash
npx wrangler login
npx wrangler d1 create maromba
```

Copie o `database_id` que aparecer e cole no `wrangler.toml` (no lugar de `COLOQUE_AQUI_O_ID_DO_D1`). Depois:

```bash
npx wrangler d1 execute maromba --remote --file=schema.sql
npx wrangler pages project create maromba --production-branch main
npx wrangler pages secret put SENHA --project-name maromba   # digite: a senha do grupo
npx wrangler pages deploy
```

O site fica em `https://maromba.pages.dev` (ou o nome que o Cloudflare mostrar).
Para publicar de novo depois de mudanças: `npx wrangler pages deploy`.

## Testar no computador

```bash
echo 'SENHA=teste' > .dev.vars
npx wrangler d1 execute maromba --local --file=schema.sql
npx wrangler pages dev
```
