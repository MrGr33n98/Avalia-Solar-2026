# PDR-027 — execução e aceite

Baseline: PR #267, fd5124e. Todos os checks executados desse SHA passaram (dois skipped). Não houve merge ou deploy. Este arquivo distingue implementação parcial de aceite em staging/produção.

| EPIC | Entrega existente | Pendência mínima para aceite |
|---|---|---|
| 01 | Seletor, preferência local, navegação de prévia | Screenshots 320–1440, preferência autenticada, E2E com flags |
| 02 | Navegação, ribbon/footer, busca/autocomplete e cards localizados; Home SSR piloto com hero institucional localizado, atalhos compactos e até quatro registros revistos por seção | Paridade integral da Home original (campanhas de banner, ribbon completo, recomendações, preview de comparação da Home, CTAs), drawer, auth, E2E e validação visual |
| 03 | Prévia empresa, FAQ, serviços; reputação e localização públicas validadas | Paridade Brand Page, reviews individuais (piloto SSR), projetos, produtos, CTAs com gating, validação visual |
| 04 | Produto/descrições piloto; comparador de empresas /compare com 133 chaves localizadas, resumo, tabela, recomendações, best match e garantias | Especificações, comparação de produtos, dados dinâmicos traduzidos, links compartilháveis por idioma, paridade funcional e visual/E2E com flags |
| 05 | Busca produto, MCP, Web e autocomplete piloto por tradução atual | Serviços, benchmark, tokenização chinês, paridade OpenSearch e homologação do autocomplete |
| 06 | Workflow, hash, jobs, limites | Demais recursos, cancelamento, retries, segurança e escala |
| 07 | Memória exata e reserva monetária | Métricas, reconciliação de fatura e glossário versionado |
| 08 | Piloto SSR de comentários públicos aprovados, revisão manual, texto original, hash e revogação; flag desligada | Auditoria de privacidade/LGPD, CLI dedicada, replies, pros/cons, UI principal, E2E com flag e cobertura real |
| 09 | HTML manual piloto | Cobertura editorial, integração, XSS e E2E |
| 10 | Navegação SaaS | Todas as telas internas e formatação |
| 11 | Navegação CRM | Pipeline, campanhas e demais operações internas |
| 12 | E-mails de conta e alguns fluxos | Leads, OTP, convites, onboarding, notificações dinâmicas |
| 13 | ActiveAdmin e eventos | Painel consolidado, papéis e testes de autorização |
| 14 | 16 comandos | Identidade autenticada, readiness, auditoria operacional |
| 15 | 7 tools com locale, SDK principal | Blocos restantes, SDKs, E2E com todos os idiomas |
| 16 | Rotas SSR noindex | Paridade, html lang, canonical, hreflang, sitemap |
| 17 | Infraestrutura backfill | Inventário read-only real, orçamento, revisão e cobertura |
| 18 | Infraestrutura analytics existente | Eventos e métricas i18n sem dados privados |
| 19 | Gates CI dedicados | Matriz visual e E2E localizada, Astryx, performance real |
| 20 | Docker/CD, schema, runbook | Staging, aprovação, backup, deploy e rollback |

Nenhum EPIC é considerado integralmente homologado. Métricas de cobertura devem usar denominador de conteúdo elegível por idioma; não usar linhas ou commits como percentual. Flags de geração e indexação não serão habilitadas sem critérios e orçamento.
