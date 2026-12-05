# Review Dashboard — navegação glass e densidade mobile

## Decisão e escopo
Refatoração de apresentação no shell existente; sem alteração de API, schema, permissão, feature flag, backend, dependência ou footerbar pública. Mantém a barra de 64px, blur de 18px, cápsula ativa, safe area e proteção do teclado. Desktop mantém sidebar e cabeçalho. No mobile reviewer, Início, Avaliações, Chat e Perfil são fixos, Mais reúne destinos secundários. A decisão substitui a distribuição mobile anterior da Spec 034: Propostas continua gated no registry e na sidebar e passa a Mais, preservando href e contexto de conversa.

## Paridade
| Origem | Destino mobile |
| --- | --- |
| Painel e avaliações | Footerbar |
| Chat | Footerbar, incluindo query de proposta |
| Detalhes do perfil e logout | Perfil |
| Favoritos, produtos que uso, conquistas, propostas quando habilitadas e demais entradas permitidas | Mais, via registry |
| Empresas, produtos, categorias hierárquicas e busca de categorias | Mais, reaproveitando MobileCategoriesDrawer |
| Anunciar e planos, ajuda, conteúdo, sobre | Mais |
| Busca global e idioma | Header |

## Geometria e UX
- Header existente 56px; busca icon-only com alvo 44px; remove avatar/hamburger redundantes do reviewer abaixo de lg.
- Footerbar glass original; não substituir por card opaco.
- Métricas: superfície única, 2 colunas abaixo de 390px, 4 a partir de 390px, rótulos e dados reais mantidos. Gráfico decorativo compacto; sem novas dependências.
- Pendência de avaliação rejeitada antes das métricas; CTA original e deep link mantidos.
- Status resumido mobile; timeline existente no desktop/detalhe.
- Bottom sheet Radix com foco, Escape, scroll interno e fechamento em desktop; logout no Perfil mobile com AuthContext.
- Sem mudança de rotas, modelos, API, política, storage ou tracking existente.

## Gate de homologação
- Jest: reviewerNavigation, capability, ReviewerMobileNav, MobileCategoriesDrawer.
- Playwright: reviewer-dashboard-viewport (320/375/1280/1440, paridade e Escape).
- Ainda requer execução dos testes, lint/typecheck/build, testes de 390/430px, iOS Safari/PWA real, acessibilidade ampliada, traduções, fluxo de correção/reenvio, chat, favoritos e propostas; medir Web Vitals e bundle contra baseline.
- Nenhum resultado de CI/produção declarado sem evidência. Rollback: não fazer merge ou reverter commits da PR.
