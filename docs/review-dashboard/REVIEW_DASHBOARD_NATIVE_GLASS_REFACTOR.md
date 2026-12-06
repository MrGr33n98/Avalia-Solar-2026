# Review Dashboard — navegação glass e densidade mobile

## Decisão e escopo
Refatoração de apresentação no shell existente; sem alteração de API, schema, permissão, feature flag, backend, dependência ou footerbar pública. Mantém a barra de 64px, blur de 18px, cápsula ativa, safe area e proteção do teclado. Desktop mantém sidebar e cabeçalho. No mobile reviewer, Início e Chat são fixos; Menu abre o drawer lateral em acordeão. A decisão substitui a distribuição mobile anterior da Spec 034: Propostas continua gated no registry e na sidebar e passa ao Menu, preservando href e contexto de conversa. Avaliações e Perfil retornam ao drawer. Não duplicar Início nem Chat no drawer.

## Paridade
| Origem | Destino mobile |
| --- | --- |
| Painel | Footerbar |
| Avaliações | Menu / Minha conta |
| Chat | Footerbar, incluindo query de proposta |
| Detalhes do perfil | Menu / Minha conta |
| Logout | Menu, ação única |
| Favoritos, produtos que uso, conquistas, propostas quando habilitadas e demais entradas permitidas | Menu / Minha conta, via registry |
| Empresas, produtos, categorias hierárquicas e busca de categorias | Menu / Explorar, reaproveitando MobileCategoriesDrawer |
| Anunciar e planos, ajuda, conteúdo, sobre | Menu / Para empresas e Ajuda e sobre |
| Busca global e idioma | Header |

## Geometria e UX
- Header existente 56px; busca icon-only com alvo 44px; remove avatar/hamburger redundantes do reviewer abaixo de lg.
- Footerbar glass original com três controles, largura máxima 300px e rótulos 12px; não substituir por card opaco.
- Métricas: superfície única, 2 colunas abaixo de 390px, 4 a partir de 390px, rótulos e dados reais mantidos. Gráfico decorativo compacto; sem novas dependências.
- Pendência de avaliação rejeitada antes das métricas; CTA original e deep link mantidos.
- Status resumido mobile; timeline existente no desktop/detalhe.
- Drawer lateral Radix de até 320px com scrim glass, foco, Escape, scroll interno, safe areas e fechamento em desktop. Quatro grupos em acordeão, somente um aberto; Minha conta inicia aberta. Breadcrumb contextual na subcategoria; retorno preserva Explorar. Logout no drawer via AuthContext.
- Sem mudança de rotas, modelos, API, política, storage ou tracking existente.

## Gate de homologação
- Jest: reviewerNavigation, capability, ReviewerMobileNav, ReviewerJourney, MobileCategoriesDrawer; cobertura de partição dos destinos sem perda, expansão exclusiva, acesso a Avaliações/Perfil e preservação do chat contextual.
- Playwright: reviewer-dashboard-viewport (320/375/1280/1440, paridade e Escape).
- Ainda requer execução dos testes, lint/typecheck/build, testes de 390/430px, iOS Safari/PWA real, acessibilidade ampliada, traduções, fluxo de correção/reenvio, chat, favoritos e propostas; medir Web Vitals e bundle contra baseline.
- Nenhum resultado de CI/produção declarado sem evidência. Rollback: não fazer merge ou reverter commits da PR.
