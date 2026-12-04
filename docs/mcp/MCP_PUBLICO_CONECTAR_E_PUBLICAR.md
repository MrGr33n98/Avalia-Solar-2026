# MCP público da Avalia Solar — ativação, conexão e publicação

> Guia operacional da abertura do MCP público (PR #335). Data: 2026-12-04.

## 1. O que é público

| Item | Valor |
|---|---|
| URL do servidor | `https://api.avaliasolar.com.br/mcp` (Streamable HTTP) |
| Autenticação | OAuth 2.1 com PKCE S256, escopo `mcp:public:read` |
| Registro de cliente | Dinâmico (RFC 7591) em `POST /oauth/register`, anunciado no metadata |
| Ferramentas executáveis | `list_integrators`, `show_integrator_profile`, `list_solar_categories`, `get_integrator_reputation`, `compare_integrators` |
| Natureza | Somente leitura de dados já públicos no site (`readOnlyHint: true`, `destructiveHint: false`) |
| Fora do escopo | MCP privado (`/mcp/private`, dados de empresa), que continua com lista restrita |

## 2. Ativação em produção (depois do merge e do deploy)

No `.env` de produção (`/root/Avalia-Solar-2026/.env`), faça backup e defina:

```
MCP_CANARY_PHASE=general_availability
MCP_OAUTH_DCR_ENABLED=true
```

Recrie só o backend, fixando a imagem que está rodando (o `.env` não define `BACKEND_IMAGE`):

```bash
cd /root/Avalia-Solar-2026
export BACKEND_IMAGE=$(docker inspect -f '{{.Config.Image}}' ab0-backend)
docker compose up -d --no-deps backend
docker exec ab0-backend bundle exec rake mcp:canary:status   # General Avail.: true
curl -s https://api.avaliasolar.com.br/.well-known/oauth-authorization-server | grep registration_endpoint
```

**Reverter:** `MCP_CANARY_PHASE=read_only`, remover `MCP_OAUTH_DCR_ENABLED` e recriar o backend.

**Manutenção:** agende a limpeza mensal de clientes dinâmicos sem uso:

```bash
docker exec ab0-backend bundle exec rake "mcp:oauth:prune_dynamic[30]"
```

## 3. Como um usuário conecta

### claude.ai e Claude Desktop
1. Configurações → Conectores → **Adicionar conector personalizado**.
2. URL: `https://api.avaliasolar.com.br/mcp`. Não precisa de Client ID: o Claude se registra sozinho.
3. Conectar → login na Avalia Solar → autorizar.

### Claude Code
```bash
claude mcp add --transport http avalia-solar https://api.avaliasolar.com.br/mcp
```
Depois, rode `/mcp` → `avalia-solar` → **Authenticate**.

### ChatGPT
O ChatGPT usa o mesmo servidor e o mesmo fluxo OAuth. O cliente já cadastrado continua funcionando.

## 4. Publicação nos diretórios

### Diretório de conectores do Claude (Anthropic)
Confira os requisitos atuais no formulário oficial antes de enviar. Itens que normalmente pedem:

- [ ] URL do servidor remoto em HTTPS, com OAuth funcionando para qualquer usuário (fase GA + DCR ativos)
- [ ] Descrição curta e longa do conector, ícone e categoria
- [ ] Lista de ferramentas com descrição e anotações de somente leitura (já presentes em `Mcp::PublicToolRegistry`)
- [ ] Política de privacidade (`https://www.avaliasolar.com.br/privacy`) e termos (`/terms`)
- [ ] Conta de teste para os revisores: usuário comum, sem permissões administrativas
- [ ] Contato de suporte e página de documentação pública
- [ ] Exemplos de prompts ("Quais integradores solares atendem Florianópolis?", "Compare a empresa A e a B")

### ChatGPT (Apps)
- [ ] Mesmo servidor e OAuth. Revisar as origens em `MCP_REMOTE_ALLOWED_ORIGINS` e as superfícies de UI (`MCP_UI_*`)
- [ ] Submissão pelo painel de desenvolvedor da OpenAI, com política de privacidade e conta de teste

### Página pública de documentação (sugestão)
`https://www.avaliasolar.com.br/mcp`: URL do servidor, como conectar em cada cliente, ferramentas, exemplos, limites de uso e privacidade.

## 5. Proteções em vigor

- Escopo sempre público para clientes dinâmicos, mesmo que o cliente peça outro escopo.
- PKCE S256 obrigatório; token opaco amarrado ao recurso canônico.
- Rack::Attack: 10 registros por IP por hora; limites existentes do transporte MCP.
- Checagem de host (`MCP_REMOTE_ALLOWED_HOSTS`) e de origem quando o header `Origin` é enviado.
- Redirect HTTPS, ou HTTP somente em loopback (RFC 8252).
