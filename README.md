# TOCA.tec — site

Site estático na Cloudflare (Workers Assets / Pages) para **www.toca.tec.br**.

A home (`index.html`) exibe a vinheta. Pedidos B2B têm páginas de acompanhamento em `/skimmer/...`.

## Acompanhamento de pedidos (v1)

Sem painel admin: o agente Cursor (ou a equipe) edita JSON + imagens no repositório e faz redeploy.

### URLs do exemplo Cronus

| URL | Função |
|---|---|
| `https://www.toca.tec.br/skimmer/cronus/` | Página principal do cliente |
| `https://www.toca.tec.br/pedido/0023-2026-12/` | Alias → redireciona para `/skimmer/cronus/` |

### Controle de acesso (escolhido)

- **Slug semi-privado** (`/skimmer/cronus`) **+ senha** na entrada da página.
- A senha **não** vai em texto claro no HTML. O arquivo do pedido guarda só o **hash SHA-256** (`passwordHash`).
- O navegador faz o hash da senha digitada (`SubtleCrypto`) e compara com o JSON.
- Sessão fica em `sessionStorage` até o cliente clicar em **Sair** ou fechar a aba.

A senha em texto claro **não** fica no repositório público nem no HTML. Guarde-a fora do git (mensagem ao cliente / notas privadas do Project) e no JSON publique só o hash.

Para gerar um novo hash:

```bash
python3 - <<'PY'
import hashlib
senha = "NOVA_SENHA_AQUI"
print(hashlib.sha256(senha.encode("utf-8")).hexdigest())
PY
```

Cole o hex em `orders/<slug>.json` → `passwordHash` e faça commit + deploy.

> Isto é um gate leve (slug + hash). Não substitui autenticação forte. Alternativa futura: senha em secret Cloudflare (Worker).

### Como o agente atualiza um pedido

1. **Dados** — edite `orders/<slug>.json` (ex.: `orders/cronus.json`):
   - `currentStageId` — um de: `confirmado`, `criacao`, `teste-filamento`, `producao`, `montagem`, `embalagem`, `enviado`
   - `lastUpdated` — data ISO `YYYY-MM-DD`
   - `stages[].summary` e `stages[].photos` — texto e fotos da etapa
   - `milestones` — marque `done` / preencha `date` conforme o orçamento
2. **Fotos** — coloque arquivos em `orders/<slug>/media/` e referencie no JSON:
   ```json
   {
     "src": "/orders/cronus/media/producao-01.jpg",
     "caption": "Impressão do corpo preto — unidade 1"
   }
   ```
   Vídeos curtos: use `.mp4` (H.264) como `src` e, se quiser, um `.gif` menor em `fallback`. Não publique originais grandes (dezenas de MB).
3. **Novo pedido** — copie o JSON do Cronus, ajuste slug/campos, crie `skimmer/<slug>/index.html` (mesmo HTML, só mude `data-order` / `data-order-url`) e, se quiser, um alias em `pedido/<numero>/index.html`.
4. **Publicar** — commit na branch, merge/deploy Cloudflare do projeto `toca-tec` (já ligado a este repo). Não é preciso inventar credenciais no chat: o deploy segue o pipeline Cloudflare já configurado no projeto Pages/Workers.

### Estrutura relevante

```
orders/cronus.json          # dados do pedido + hash da senha
orders/cronus/media/        # fotos por etapa
skimmer/cronus/index.html   # UI do cliente
pedido/0023-2026-12/        # redirect/alias
css/pedido.css
js/pedido.js
```

### Deploy

`wrangler.jsonc` publica a pasta do repo como assets (`html_handling: auto-trailing-slash`). Arquivos de git/config ficam de fora via `.assetsignore`. Se o domínio ainda não apontar para o projeto Cloudflare deste repo, no dashboard: projeto **toca-tec** → custom domain `toca.tec.br` / `www.toca.tec.br`.
