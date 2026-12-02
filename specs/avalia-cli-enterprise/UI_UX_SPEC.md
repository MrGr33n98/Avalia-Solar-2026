# UI/UX Spec — Enterprise TUI A+++

- **Direção Visual:** IBM Carbon / Swiss Design terminal-native em `tools/avalia-cli/cli_anything/avalia/ui/mission_tui.py`.
- **Estrutura do Command Center (`avalia mission open`):**
  - Cabeçalho com versão, ambiente (`LOCAL`/`STAGING`/`PROD`) e papel (`ADMIN`).
  - Barra de KPIs (`TASKS OPEN`, `AGENTS ACTIVE`, `DLQ PENDING`, `EXECUTIONS`).
  - Diretório de 20 módulos (`01 Overview` .. `20 Settings`) em grid de 2 colunas (>= 90 cols) ou lista compacta (< 90 cols).
  - Painel de detalhes do módulo ativo carregado sob demanda via backend (`R`).
  - Rodapé de saúde (`API ● DATABASE ● REDIS ● WORKERS ●`) e atalhos (`Tab/Setas`, `:`, `/`, `?`, `R`, `A`, `Q`).
- **Acessibilidade e Segurança:** compatível com `--no-color`/`NO_COLOR`, saída `--json` estruturada, escape de caracteres de controle (`_safe()`) contra terminal injection e zero exposição de segredos.

