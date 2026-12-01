# Spec 035 — Avalia Solar Terminal Operating System (`v0.15.0`)

**Status:** Fases 1 e 2 implementadas e verificadas (`cli-anything-avalia v0.15.0`)  
**Branch:** `feat/spec-028-avalia-cli-anything`  
**Stack:** `Click` + `Rich` (`rich>=13.0.0`) + `Prompt Toolkit` (`prompt-toolkit>=3.0.0`) + `Pytest`

---

## Produtos Entregues

### Fase 1 — Avalia Solar Rich CLI (Design System transversal)
- **Tema e Acessibilidade (`ui/theme.py`):** paletas `dark`, `light` e `mono` (azul institucional + amarelo solar), badges de risco (`R0`–`R3`) e ambiente (`LOCAL` / `PROD`) sempre com texto explícito, suporte a `--no-color`, `--theme`, `NO_COLOR`, `AVALIA_NO_COLOR` e fallback ASCII em pipes/não-TTY.
- **Command Registry vivo (`ui/registry.py`):** introspecção direta da árvore Click (`build_tree`, `stats`, `welcome_sections`, `group_sections`, `siblings`, `suggest`, `search`) + cache leve de cobertura (`~/.cache/avalia-cli/coverage.json`) populado por `avalia tools coverage`.
- **Componentes ASCLI (`ui/components.py`):** `ascli_banner`, `ascli_header`, `ascli_breadcrumb`, `ascli_metrics`, `ascli_table`, `ascli_execution_summary` (`EXECUTION COMPLETE` / `DRY-RUN PREVIEW` / `EXECUTION FAILED` com ação sugerida), `ascli_diff`, `ascli_footer`.
- **Menus Contextuais & Multinível (`ui/menus.py`):**
  - `avalia` (sem args) exibe Welcome Screen institucional com contagem real de comandos, domínios e tabelas (ou JSON estruturado com `avalia --json`).
  - `avalia <domínio>` e `avalia <domínio> <subdomínio>` (ex.: `avalia products`, `avalia products media`, `avalia reviews collection`, `avalia crm email`) abrem menu contextual automático com exit code `0`, agrupado por seção/risco e breadcrumb.
  - `avalia menu [caminho...]` e `avalia tree [domínio]`.
- **Command Help Premium (`ui/help_formatter.py`):** formatação Rich padronizada em todos os comandos e grupos (`DESCRIPTION`, `USAGE`, `ARGUMENTS`, `OPTIONS`, `GOVERNANCE & EXECUTION`, `RELATED COMMANDS`) sem quebrar compatibilidade com testes nem exigir `rich-click`.
- **ReplSkin sobre Rich (`utils/repl_skin.py`):** reescrito internamente em Rich preservando 100% da API pública — todos os 197 renderers legados e 188 `render_generic()` herdam o visual automaticamente.
- **Compatibilidade com Agentes:** `--json` permanece 100% puro, sem banners, sem ANSI e com códigos de saída preservados (`0`, `1`, `2`).

### Fase 2 — Avalia Solar Smart Shell & Shell Completion
- **Smart Shell (`ui/smart_shell.py` — `avalia shell` / `avalia repl`):**
  - Autocomplete em tempo real (`AvaliaCompleter`) lendo o registry vivo: domínios, subcomandos, busca por prefixo/substring e opções `--flag` extraídas do contrato Click.
  - Navegação de contexto (`cd <domínio>`, `..`, `env local|prod`, `search <termo>`, `tree`, `menu`, `clear`, `exit`).
  - Toolbar inferior com ambiente ativo, contexto, contagem de comandos e histórico persistente (`~/.cli-anything-avalia/history`).
- **Autocomplete nativo do SO (`avalia completion bash|zsh|fish`):** emite script oficial do Click (`_AVALIA_COMPLETE=<shell>_source avalia`) + `--install-hint`.

### Fase 3 — Avalia Solar Command Center (Planejado)
- TUI em tela cheia com `Textual` reutilizando `ui/registry.py`, `ui/theme.py` e `ui/components.py`.
