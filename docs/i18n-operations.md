# Localization Center — operações PDR-027

## Comandos de inspeção

Usar o CLI instalado no ambiente autorizado; nenhum comando abaixo grava dados, enfileira jobs ou chama IA.

- `i18n readiness`: flags efetivas do processo Rails, reservas em milionésimos de USD, limites e bloqueios de geração. Não verifica flags compiladas do frontend, deploy, saúde de provedor, identidade individual de operador ou fatura.
- `i18n inventory --type Product --locale en --limit 100`: janela de registros ativos/elegíveis e status por campo/idioma; repetir com `--after-id` igual a `next_after_id` até retornar null.
- Tipos aceitos: Product, Category, Company, Article, CompanyService, CompanyFaq, CategoryFaq e Review (este último depende da flag de prévia). O HTML do artigo depende da flag e validação existentes.
- Status mutuamente exclusivos: published (hash atual), draft, revoked, stale (publicação antiga sem registro atual), missing (sem registro atual nem publicação antiga). Somente published conta no numerador. Nenhum texto ou dado de autor no retorno.
- Para cobertura global, somar numeradores e denominadores das janelas por recurso e idioma, não calcular média das porcentagens. O inventário é uma observação por janela, não snapshot transacional do catálogo inteiro.
- O painel Localization Center no índice autorizado de Traduções do ActiveAdmin exibe uma amostra de 25 registros e diagnóstico do orçamento. Não substitui o workflow de curadoria nem o CLI para inventário completo.

## Aceite operacional ainda necessário

Executar em staging com flags e dados de teste; verificar autorização e segregação de papéis, latência com catálogo grande, identidade autenticada de operador e reconciliação da fatura. A execução de backfill, geração paga, publicação ou ativação pública depende de aprovação e orçamento. As flags existentes permanecem inalteradas.
