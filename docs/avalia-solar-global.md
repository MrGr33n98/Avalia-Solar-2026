# Avalia Solar Global — implantação incremental

## PR 01 — fundação da navegação (prévia, não lançamento)
- Cinco locales permitidos: pt-BR, en, es, pt-PT, zh-CN.
- Dicionário tipado, fallback explícito, preferência local com tolerância a armazenamento bloqueado.
- Seletor compacto no cabeçalho existente e traduções dos rótulos principais e da barra PWA.
- Ativação em build de homologação: NEXT_PUBLIC_I18N_NAV_PREVIEW=true. Desligado por padrão. Não é uma tradução completa: menus internos, conteúdos e autenticação permanecem como antes.
- Não há novas rotas indexáveis, cookies de idioma, chamadas a IA, alteração de middleware, mudança de canonical ou dependências nesta prévia. A linguagem global do documento segue pt-BR.
- Testes exigidos: npm run typecheck; npm test -- --runInBand __tests__/i18n/navigation.test.ts; testes de Navbar e MobileBottomNav; Playwright nos cinco idiomas, 320/390/768/1280px, teclado, recarga e persistência. Conferir Astryx doctor antes da entrega.

## PR 02 — motor de tradução de conteúdo
Inventariar campos e serializers de Company, Product, Category, Service, Article e FAQ. Adotar armazenamento persistente com identificador de entidade, locale, campo, hash do original, estado, versão e origem; índices únicos, allowlist e migrations reversíveis. Jobs idempotentes, limite de gasto, retries com backoff, revisão, glossário e preservação de especificações numéricas. Nunca traduzir CNPJ, identificadores, modelos ou valores elétricos. Separar opiniões originais e traduções identificadas. Não enviar dados privados a provedores.

## PR 03 — páginas públicas e roteamento
Avaliar integração next-intl compatível com Next 14 e lockfile real. Preservar rotas pt-BR sem prefixo. Implementar apenas caminhos públicos explicitamente permitidos; nunca permitir bypass do middleware de autenticação ou host firewall via prefixo. Navegação interna localizada, SSR e lang correto por página. Cache e ISR isolados por locale; sem variação invisível por cookies. Não ativar páginas incompletas. Testar PWA, busca multilíngue, formulários, comparador, localização brasileira e fallback de dados.

## PR 04 — SEO internacional
Canonical autorreferente; hreflang recíproco apenas entre traduções realmente publicadas; x-default para pt-BR; sitemap por locale; metadata e JSON-LD traduzidos; robots e auditoria de links. Não forçar redirecionamento por geolocalização ou idioma do navegador. Preservar URLs e redirects existentes.

## PR 05 — gestão e MCP
Translation Center com permissões, cobertura, custos, aprovações, reprocessamento e auditoria. CLI com dry-run, reason, JSON, confirmação, limites e rollback; MCP com locale validado e resposta localizada sem modificar autorização ou schema inadvertidamente. Dashboard, CRM, e-mails e app nativo têm rollout próprio.

## Critérios para lançamento
CI verde, cobertura por rota e locale, revisão terminológica humana, ausência de regressões de autenticação e cache, smoke em staging, validação SEO e plano de rollback. A prévia não é equivalente à plataforma global.

## Implementação incremental do motor (em revisão)
- Migration e registro de traduções por hash da origem, workflow de rascunho/publicação/revogação e leitura em lote sem N+1.
- Geração individual opt-in para Product/Category através do gateway existente. Não há disparo automático ou lote pago; sem custos executados nesta entrega.
- Conteúdo HTML e acima dos limites não é aceito neste piloto. Revisão humana obrigatória; validação numérica é apenas um guardrail.
- ActiveAdmin de revisão protegido por flag LOCALIZED_CONTENT_ADMIN_ENABLED. Rake localized_content:status e localized_content:generate (simulação padrão).
- Antes de liberar: rodar migrations e regenerar schema em ambiente Rails; testes de persistência, autorização e concorrência; orçamento/limites, filas e auditoria de conteúdo; revisar visibilidade de origem e configuração do provedor. Nenhuma página ou API pública foi integrada por este commit.

## Piloto de consumo do catálogo e CLI (em revisão)
- API de listagem e detalhe de produtos aceita locale explícito quando LOCALIZED_CONTENT_PRODUCT_API_ENABLED=true. As traduções revisadas são aplicadas por campo e os fallbacks são informados; respostas localizadas são no-store. Busca ainda usa os textos originais.
- CLI R0: avalia i18n locales; avalia i18n status; avalia i18n coverage --resource products --locale en (ou categories). Cobertura conta somente campos de texto simples elegíveis, não representa toda a plataforma.
- Helper de caminhos e hreflang testado por contrato, mas ainda não conectado às rotas, metadados ou sitemaps. Não emitir alternates sem tradução completa e rota publicada.
- Pendências: integração Web/PWA do catálogo, empresas, categorias, conteúdo HTML, revisão de privacidade, filas e orçamento de tradução, cobertura real, URLs localizadas, SEO, MCP, SaaS/CRM, E2E e rollout.

## Lotes limitados e fila (em revisão)
- LocalizedContentGenerateJob usa a fila default, com digest esperado para não traduzir versões antigas. BatchPlan limita registros e jobs por execução e devolve cursor.
- LocalizedContentAttempt registra tentativas antes do provedor e impede duplicação no mesmo dia; limite diário global explícito (0 por padrão, máximo 100). Uma tentativa pode consumir duas chamadas via fallback; isso não é um teto monetário.
- Rake localized_content:batch opera em dry-run por padrão; APPLY=true exige REASON e flags. localized_content:stage importa tradução manual revisável de JSON com digest. Não existe callback automático de cadastro ainda.
- Não executar backfill real até homologar migrations, testes, visibilidade, orçamento, curadoria, fila e consumo de tokens.

## MCP público — piloto
- Flag MCP_PUBLIC_LOCALIZATION_ENABLED (desligada por padrão) adiciona locale opcional a list_solar_categories e show_integrator_profile. Validação por allowlist; uso de tradução publicada e atual; campos de fallback identificados. Não muda nomes, autorização, cursor de outros endpoints ou schema de ferramentas privadas.
- Traduções da descrição do perfil e nome/descrição da categoria apenas. Limitações, busca, demais tools, SDK, interface e documentação multilíngue permanecem pendentes.

## Prévia Web/PWA de conteúdo publicado
- GET /api/v1/localized_content/:resource/:id?locale=en, somente produtos, empresas, categorias e artigos publicamente elegíveis. Exibe apenas campos allowlisted com digest atual; sem cache.
- Flag de backend LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED e flag de frontend NEXT_PUBLIC_I18N_CONTENT_PREVIEW, ambas desligadas por padrão. Requer também prévia de navegação para escolha de locale.
- Bloco acessível de prévia em páginas de detalhe, com indicação de conteúdo original preservado e fallback. Não substitui a página inteira, não muda SEO e não traduz texto integral de artigos.
- Testes de contrato no frontend e testes de rejeição no endpoint. Validar com registros reais em staging antes da ativação.

## Terminologia e busca
- Glossário fotovoltaico inicial com 10 conceitos nos quatro idiomas adicionais, integrado ao prompt de geração. Revisão terminológica humana pendente.
- Busca na API de produtos inclui descrições traduzidas publicadas e atuais quando flag PRODUCT_API está ativa e locale é explícito. O comportamento original permanece por padrão. Ainda não conectado à pesquisa geral Web/PWA; validar custo do EXISTS em volume.
- Rótulos principais de detalhe de produto traduzidos sob flag de prévia. Não representa tradução integral da interface nem de especificações.

## Catálogo de produtos — conexão Web/PWA
- O seletor passa o locale à listagem e busca de produtos quando a prévia de conteúdo está ativa. A API preserva identificação, preços e especificações, e informa os campos traduzidos e em fallback.
- Requisições localizadas desabilitam cache de cliente e usam a chave de idioma para indicar carregamento na troca. A listagem original continua SSR/ISR; não há alteração de canonical ou novas URLs.
- Filtros, banners, cards e detalhes ainda contêm rótulos portugueses. Testar alternância rápida, falhas de rede, paginação e integridade dos dados em staging.

## Rotas internacionais SSR — prévia restrita
- Quatro prefixes (/en, /es, /pt-pt, /zh-cn), home introdutória e detalhes resumidos de produtos, empresas, categorias e artigos. Apenas traduções atuais e publicadas, 404 se indisponíveis; erros de upstream não viram 404.
- Sem rewrite de rotas existentes. Middleware rejeita qualquer caminho fora da allowlist e impede acesso nas superfícies CRM/SaaS. Rotas no-store e noindex/nofollow; canonical aponta ao original.
- Flags: I18N_PUBLIC_ROUTES_PREVIEW_ENABLED (servidor Next), NEXT_PUBLIC_I18N_ROUTES_PREVIEW (navegação da home), LOCALIZED_CONTENT_PUBLIC_PREVIEW_ENABLED (Rails). Todas desligadas por padrão. Para o seletor, manter NEXT_PUBLIC_I18N_NAV_PREVIEW=true.
- Idioma explícito da URL vence a preferência local. O conteúdo SSR tem atributo lang; documento raiz e shell legado ainda precisam de migração integral. Links da home vão ao catálogo brasileiro, não são listagens internacionais.
- Não adicionar hreflang ou sitemap de prévias. Lançamento depende de páginas completas, shell traduzido, lang de documento, testes, cobertura e metadados recíprocos.

## Auditoria de cobertura e gates de SEO
- CLI coverage agora inclui companies/articles além de products/categories; articles exige publicação efetiva. avalia i18n audit produz matriz 4 recursos x 4 idiomas adicionais. Mede campos simples elegíveis, não tradução de toda a interface.
- Metadata centralizada das prévias usa canonical absoluto original, noindex/nofollow explícito também para Googlebot e sem hreflang. Teste de regressão incluído na suíte SEO existente. Não alteramos sitemap-index nem anunciamos URLs incompletas.
- Teste de integração de categoria aprovada e invalidação após mudança de origem; pendente CI com PostgreSQL real.

## Interface do catálogo e Brand Pages
- Dicionário tipado com 60 rótulos em cinco idiomas: filtros estáticos de produtos, ordenação, estados vazio/erro, alternador de visualização, abas de empresa e CTAs. Flag de conteúdo existente preservada, sem mudanças em valores de filtros, moeda BRL, IDs, permissões ou analytics.
- Atributos técnicos dinâmicos, nomes de categorias sem tradução aprovada, conteúdo de abas, formulário de orçamento e outros componentes ainda requerem cobertura. Testes de dicionário adicionados.

## FAQ internacional e CI dedicado
- Cinco perguntas e respostas adaptadas do conteúdo público da home nos quatro idiomas adicionais, renderizadas no servidor em elementos details/summary. Sem dados privados, preços fictícios ou nova promessa comercial. Ainda não equivale à home brasileira completa.
- Workflow i18n-contracts.yml executa testes dedicados de frontend/SEO, Rails/PostgreSQL isolado com migrations e Zeitwerk, e CLI. Geração externa desativada no CI. Não modifica gates obrigatórios existentes nem publica conteúdo. Aguardar resultados do workflow para validar a implementação.

## Conversão e comparação
- 56 chaves em cinco idiomas para QuoteCTA, cabeçalho/stepper/rodapé do wizard, seleção de solução/perfil, campos de contato, checkbox e resumo comparativo. Provider envolve os modais globais. Valores enviados, LGPD, OTP, validações, preços e regras comerciais não mudam. Consentimento, detalhes, revisão, OTP, erros e sucesso do wizard continuam em português; não é cobertura integral.
- CI inicial: corrigida expectativa do cabeçalho X-Robots-Tag para aceitar noarchive adicional, mantendo noindex/nofollow obrigatórios. Corrigido import circular da CLI movendo ReplSkin para o momento de uso. Validação de import/registro adicionada. Resultado do novo CI pendente.

## Wizard — detalhes, revisão, OTP e sucesso
- 78 frases com quatro traduções adicionais; rótulos dos campos e opções, resumo de revisão, OTP, confirmação, consentimento com aviso de documentos legais em português. Valores canônicos e validações não mudam; mensagens desconhecidas do backend permanecem originais. Textos jurídicos completos e revisão profissional das traduções ainda pendentes.
- CI dedicado do commit 9957b14: frontend, PostgreSQL/Rails e CLI passaram. Novo commit requer validação própria.

## Curadoria de traduções
- Edição de rascunhos no ActiveAdmin com Pundit, validação de origem/números, bloqueio de edição de publicados e controle otimista pelo digest de texto. Revisão não publica automaticamente. Log de operação inclui ID e revisor, sem texto.
- CLI R0: avalia i18n queue --locale en --limit 25; avalia i18n attempts --days 7. O segundo mede reservas, não custo monetário. Operações de escrita continuam no Rails/ActiveAdmin; não criar UPDATE SQL que contorne Workflow e revisão.
- Testes de revisão e import/registro adicionados. Validar formulário e autorização administrativa em staging.

## SaaS, CRM e notificações — primeira etapa
- 118 frases com quatro traduções adicionais. Flag independente NEXT_PUBLIC_I18N_DASHBOARD_PREVIEW, desligada por padrão. Navegação de empresa, CRM e mobile, filtros e telas de notificações. IDs, URLs, regras de acesso e chamadas API não mudam. Mensagens dinâmicas do servidor e conteúdo privado não são enviados a IA. Outras telas e e-mails ainda pendentes.
- CI dedicado no commit df363bd: frontend, Rails e CLI aprovados. Novo head requer novos testes.

## Navegação e ações de notificações
- Mais 37 entradas para a sidebar real do reviewer, toolbar do painel empresarial e ações de notificação. Seletor de idioma na toolbar quando as flags de dashboard e navegação estão ativas. Datas relativas nos idiomas adicionais via Intl, comportamento pt-BR mantido. Título/corpo das notificações permanecem originais; não há envio externo de dados privados. Ações existentes de desativar/reportar exibem alertas locais e não comprovam persistência; não alterar comportamento sem implementação própria.

## Preferência de e-mail e segurança da conta
- Migration user_locale_preferences com FK/cascade e unicidade por conta; endpoint autenticado GET/PATCH /api/v1/locale_preference sem aceitar identidade de terceiros. Configuração explícita nas telas de notificações. Flags LOCALIZED_TRANSACTIONAL_EMAIL_ENABLED e NEXT_PUBLIC_I18N_EMAIL_PREFERENCE_ENABLED desligadas por padrão. Não inferir idioma de localização ou enviar informações privadas para IA.
- 22 frases traduzidas para os quatro idiomas adicionais nos templates de confirmação e redefinição de senha, HTML e texto, rodapé e lang. Tokens, remetente, URLs e identidade visual preservados. Outros mailers, OTP de lead sem usuário, preferência na inscrição e texto de notificações ainda pendentes. Preferência independe do idioma de navegação.
- Testes de isolamento de conta, allowlist, fallback, links de segurança e multipart adicionados ao CI dedicado. Nenhuma migration executada em produção.

## E-mails de conta — ampliação
- Todos os sete templates do UserMailer (confirmação, duas variantes de recuperação de senha, aprovação, rejeição, boas-vindas, alteração de dados) localizados em HTML e texto. Campos conhecidos de alteração de dados traduzidos; valores privados nunca incluídos pelo novo código. Preferência UI vinculada ao usuário autenticado para evitar reutilizar estado de outra conta. Ações iniciais de cadastro sem preferência persistida continuam em pt-BR.
- Ainda faltam mailers de empresa, leads/OTP, avaliações, notificações genéricas e conteúdo dinâmico. CI anterior bd5bfbd passou nos três jobs dedicados; novo head ainda requer validação.

## E-mails de acesso, avaliações e notificações
- 37 novas chaves para CompanyAccessMailer (aprovação/rejeição), ReviewMailer (resposta), ReviewDecisionMailer (moderação) e NotificationMailer.system_notification. HTML/texto e assunto respeitam preferência persistida do destinatário. Identidade empresarial, respostas, motivos fornecidos e notas de moderação permanecem originais; interpolação usa strings escapadas normalmente pelo ERB. Sem chamadas externas.
- E-mails enviados a endereço empresarial sem usuário explícito, convites, OTP de lead e múltiplos destinatários permanecem pt-BR até definir preferência do destinatário de forma segura. Onboarding que envia senha provisória é fluxo legado e requer revisão de segurança independente.
- CI dedicado a9974e1 aprovado nos três jobs; novos testes de mailers aguardam execução.

## CLI de escrita — workflow Rails
- inspect/generate/batch/publish/revoke; transporte JSON via stdin para tarefa Rake fixa, sem SQL de escrita. Default dry-run; apply exige flag LOCALIZED_CONTENT_CLI_WRITE_ENABLED, operador declarado, motivo e hash da origem/plano/texto. Publish/revoke validam hash sob lock. Geração mantém allowlist de produtos/categorias e orçamento de tentativas.
- Operador CLI é identidade declarada por operador com acesso Docker/SSH, não autenticação individual; log estruturado e reviewed_by não equivalem a trilha imutável. Restringir acesso ao container e validar caminho de execução real em staging. Falha parcial de lote/timeout exige reconsultar antes de repetir. Revisão humana deve ocorrer no ActiveAdmin antes de publish, inspect não exibe texto. Sem execução de produção nesta entrega.

## Curadoria CLI e histórico durável
- import/revise via arquivo UTF-8 de até 4000 bytes, preview por padrão, confirmação de plano, sem publicar automaticamente. Import não sobrescreve registros existentes, revise usa hash da versão anterior sob lock. history lista até 100 eventos. Total 14 comandos i18n.
- Migration localized_content_events: eventos stage/revise/publish/revoke gravados na mesma transação da alteração, com status/hash antes/depois, ator e motivo quando fornecido, sem texto integral. ActiveAdmin exibe últimos 25 eventos e exige digest em publish/revoke. Eventos readonly via ActiveRecord, não são imutáveis contra acesso direto ao banco. Não cobre operações anteriores à migration, enfileiramento de lote, falhas ou autenticação individual de operador.
- Testes de curadoria, importação sem sobrescrita, confirmação de plano e histórico. Homologar migration e fluxo real antes de ativar escrita em produção.

## Translation Memory — correspondência exata
- Flag LOCALIZED_CONTENT_MEMORY_ENABLED desligada por padrão. Geração de produtos/categorias consulta candidatos publicados com mesmo tipo, campo, idioma, hash e origem byte a byte, ainda elegíveis no catálogo. Limite conservador de 20 candidatos, divergências impedem reuso. Índice parcial para busca.
- Reuso cria apenas rascunho, com proveniência memory:<id>, sem chamada ao provedor ou reserva de tentativa externa; exige revisão independente. Não há matching aproximado, tradução de HTML ou garantia de equivalência contextual. Geração também passa a recusar sobrescrita concorrente de uma tradução criada enquanto o provedor responde.
- Testes de reuso, origem alterada, flag desligada e conflito de traduções. Sem medição de economia real ou chamada a provedor nesta entrega.

## Reserva monetária e telemetria
- Antes de cada geração externa, reserva persistida sob o mesmo advisory lock de tentativas. Valores inteiros em milionésimos de USD: LOCALIZED_CONTENT_DAILY_USD_MICROS, LOCALIZED_CONTENT_MONTHLY_USD_MICROS, LOCALIZED_CONTENT_ATTEMPT_USD_MICROS; todos obrigatórios e positivos, por tentativa <= diário <= mensal. Configuração ausente bloqueia IA; memória exata não requer reserva. Tentativas legadas sem valor no mês bloqueiam geração até reconciliação operacional. Nenhuma configuração de preço aplicada.
- O operador deve definir uma reserva conservadora abrangendo modelo primário, possível fallback, tokens e tarifas. Não é teto de fatura: não há verificação de tarifas reais, contabilização completa de chamadas malsucedidas/fallback nem reconciliação do provedor. Reservas não são liberadas em falhas; telemetria de resultado/modelo/tokens quando disponível. Limite diário UTC e mês calendário UTC.
- CLI R0 i18n costs --days 30, total de reservas, tentativas sem preço e tokens reportados. Testes de bloqueio diário/mensal, configuração e falha. 15 comandos i18n.

## MCP — expansão de categorias localizadas
- locale opcional também em list_integrators e compare_integrators, sob flag MCP_PUBLIC_LOCALIZATION_ENABLED existente. Nomes de categorias aprovados e atuais nos resultados de listagem, perfil e matriz comparativa; fallback explícito por objeto. IDs, slugs, critérios, ranking, números, ordem original e acesso público preservados; cursor inclui locale nos filtros da listagem. Sem tradução de consulta, serviços livres ou demais campos; reputação/serviços/storefront continuam sem novo locale. Testes de contrato e invalidação acrescentados. Rake de lote também verifica configuração monetária antes de enfileirar.

## MCP — serviços, reputação e storefront
- Todos os sete tools públicos existentes aceitam locale quando MCP_PUBLIC_LOCALIZATION_ENABLED está ligada e suas flags próprias estão ativas. Serviços usam traduções atuais aprovadas de CompanyService e Category, limitadas aos itens selecionados pela vitrine e à empresa solicitada. Reputação localiza ressalvas, preserva métricas. Storefront localiza CTA e headline com fallback explícito; projetos, produtos/modelos, simulador e UI SDK ainda não são integralmente traduzidos.
- Adaptador MCP do storefront corrige incompatibilidade anterior entre envelope v1/avalia_solar_verified_storefront e validador 1.0.0/company_declared. Não altera API Web legada; clientes que consumiam executor diretamente devem observar mudança de envelope. Validação de referência e filtro de produtos ativos próprios, marca escalar em vez de serializar associação. Não altera critérios de plano.
- Ressalvas estáticas principais em cinco idiomas. Mensagens dinâmicas, metadados geográficos, descoberta textual e SDKs ainda requerem cobertura. Testes de integração via OutputValidator e fallback. CI anterior Rails/CLI aprovado; frontend em execução na primeira consulta.

## MCP UI SDK — localização da interface
- Dicionário de 117 frases para quatro idiomas adicionais. Locale explícito de toolInput (não inferido pelo navegador), propagado às consultas subsequentes dos sete tools, mantendo contrato original sem locale. Contexto React com fallback pt-BR e lang no documento. Zod mantém metadados de tradução para categorias, perfil e storefront.
- Rótulos principais de busca/categorias/perfil/comparador/reputação/storefront, cards, verificação, rating, carregamento/erro e evidências. Moeda BRL e fuso BRT preservados. Aviso de fallback em descrição/headline. Ainda faltam blocos especializados (matriz, reviews, galeria, simuladores adicionais, catálogo, FAQ), revisão humana e E2E localizado. Testes unitários adicionados; não implica deploy dos bundles.

## Busca MCP localizada e gate de SDK
- list_integrators mantém pesquisa por nome/slug e, somente com locale adicional e flag MCP, consulta descrição traduzida publicada cujo hash corresponde à origem atual (pgcrypto). Escopo ativo, filtros, ordenação e cursor preservados. Sem tradução externa da consulta, sinônimos, stemming ou busca semântica. Busca Web geral continua pendente.
- Testes PostgreSQL de rascunho, publicação, idioma, origem alterada, escopo e flag. CI dedicado inclui npm run verify do pacote MCP UI (TypeScript, Vitest e build). Medir latência/EXPLAIN com volume real em staging antes de ativar.

## Ajuste de performance do MCP UI
- Build do commit 97aec46 falhou no gate existente de 120 KiB gzip: search 128304 bytes > 122880. Dicionário estático transferido para resposta MCP em data.ui_copy, somente locale solicitado, com limite de envelope preservado e fallback pt-BR se exceder. Widget valida shape/tamanho e locale; textos renderizados como strings. Não ampliar limite de bundle. Sem tradução externa ou rede adicional. Testes do build ainda necessários para comprovar correção.

## Listagens SSR internacionais e correção de CI
- Rotas /{en,es,pt-pt,zh-cn}/{companies,products,categories,blog}: listagem paginada de conteúdo aprovado e atual, até 25 candidatos por página, cursor por ID. Candidatos desatualizados são descartados (página pode ser vazia com próxima página). Home internacional aponta para listagens localizadas; detalhe preserva URL canônica original. Flags e noindex/no-store mantidos; sem hreflang ou sitemap até publicação integral. Sem cópia de dados privados ou tradução automática.
- CI 65f10c1: Rails, frontend e CLI dedicados passaram; MCP UI falhou por import React não utilizado e bundle search 123237 > 122880 bytes. Removido import e alinhado target Vite ES2022 ao tsconfig existente; limite mantido. Compatibilidade de WebViews e build ainda requerem CI. Não há evidência de que tamanho já passou.

## FAQs, serviços e navegação entre traduções
- Detalhes internacionais de empresas/categorias exibem até 20 FAQs candidatas publicadas e atuais, com ambas as traduções aprovadas; empresas exibem até 12 serviços candidatos visíveis com nome e descrição aprovados. Sem tradução externa, sem HTML e sem alteração das páginas originais. Limites aplicados antes de filtrar traduções; não constituem catálogo completo. Conteúdo que não tem tradução atual fica na página original.
- API informa idiomas com campos mínimos de prévia aprovados e frontend oferece links na mesma página nesses idiomas, além de retorno à listagem. Isso é navegação, não hreflang; canonical original e noindex permanecem. Testes de invalidação e payload adicionados.
- CI 20571f8: quatro jobs i18n aprovados, incluindo build MCP UI abaixo do limite. Job MCP Legacy/Modern bloqueado no ui-registry por imports de localização não declarados. Adicionado item as-localization e dependências explícitas, sem relaxar validador. Novo CI pendente.

## Artigos — corpo HTML revisado (piloto manual)
- Campo Article.content sob flag LOCALIZED_CONTENT_ARTICLE_HTML_ENABLED (OFF). Importação manual até 32 KB, hash da origem integral, aprovação e revogação pelo workflow existente. Valida árvore, atributos, números, sanitização original e traduzida; rejeita alteração de links, estrutura ou código. Alt/title/aria-label podem ser traduzidos. Sem geração automática de HTML. Artigos fora da estrutura/limite aceitos continuam com resumo e link ao original.
- Página internacional SSR recebe corpo atual aprovado e usa ArticleHtmlRenderer existente. Noindex e canonical original mantidos. Nenhum conteúdo real importado; revisão semântica/humana, acessibilidade, testes XSS e E2E ainda necessários antes de ativar. CLI source (16º comando) para origem pública elegível e hash; import articles --field content, revise --article-html. Coverage continua texto simples e não mede HTML. Rake legado stage continua limitado e não suporta HTML nesta etapa.

## Preparação da implantação
- Flags públicas conectadas aos ARG/ENV do Dockerfile e pipelines CD de produção, frontend e staging; default false, variáveis staging independentes. Flags de runtime e orçamento documentadas no .env.example. Contrato de schema CD inclui tabelas, colunas, unicidade, pgcrypto e seis migrations. Runbook docs/i18n-release-runbook.md. Nenhum ambiente modificado. Novo CI e staging obrigatórios antes de produção.

## PDR 027 — navegação P0
- Seletor compacto já está entre busca e hambúrguer; usa alvo 44px no header público, globo sem sigla abaixo de sm e logo menor somente com flag ativa. Select nativo preserva teclado/leitor de tela. Preferência inicial considera variantes suportadas do navegador; localStorage e URL mantêm precedência. Preferência autenticada de interface ainda pendente.
- Listagens e home preservam seção ao trocar idioma; detalhes internacionais registram idiomas aprovados do servidor e opções indisponíveis ficam desativadas. Sem URL inventada para detalhes ou área privada. Detalhe original mantém prévia inline. Navbar e bottom nav mantêm idioma de home/empresas/blog quando a rota já é internacional. Reset de cursor ao trocar idioma é intencional. Busca/menus ainda têm rotas originais.
- Testes puros para destino e resolução de browser; validação visual de larguras, Astryx e E2E com flags ligadas continuam obrigatórios. Sem deploy.

## PDR 027 — atalhos e rodapé
- 70 chaves para ribbon, acessibilidade e footer. Tradução estática condicionada à flag de navegação; URLs, dados geográficos, horários locais, links legais e identidade preservados. Footer vira componente cliente para consumir contexto, ainda renderizado no servidor pelo Next; impacto de bundle deve ser medido no gate de produção. Menus e páginas de destino incompletos continuam originais.
- Matriz rastreável de 20 EPICs em specs/027-global-i18n-platform/STATUS.md. Não equivale a homologação. CI do novo head ainda pendente.

## PDR 027 — busca Web multilíngue (piloto)
- LOCALIZED_CONTENT_WEB_SEARCH_ENABLED=false por padrão. Search/all aceita locale; PostgreSQL consulta OR com campos atuais publicados (Company description, Product description/short_description, Category name/description/short_description, Article title/excerpt). Preserva escopo original, filtros e ordenação SQL antes da paginação. Tradução de descrições empresa/produto e título artigo no payload; nomes de categorias permanecem originais para filtros por nome. Sem tradução de reviews. Consulta localizada usa PostgreSQL quando não há filtro geo; OpenSearch não indexa traduções ainda e o ranking desse backend pode diferir. Fallback legado desativado para locale, sem cache, limite 640 bytes. Front mantém SSR pt-BR e refaz busca cliente no idioma escolhido, sem fallback que burle filtros. Ainda pendem autocomplete, benchmark, idioma de todas as labels, busca por serviços, HTML, acentuação avançada e paridade OpenSearch. Sem deploy.

## PDR 027 — interface de busca
- 77 mensagens para hero, tabs, filtros, ordenação, empty state, paginação, CTA e erros; BRL, valores dos filtros e URLs preservados. Aviso de fallback para buscas em locale adicional. Corrige empty state quando só há categorias/artigos. Ainda pendem contagens pluralizadas completas, labels dinâmicos, cards, autocomplete e validação visual.

## PDR 027 — autocomplete localizado
- SuggestionService integra o mesmo predicado de tradução publicada e hash atual para quatro recursos. Limite 1–10, consulta até 640 bytes, produtos ativos e artigos publicados (inclusive caminho original), empresas ativas e categorias ativas. OpenSearch não usado para consultas localizadas. Resposta localizada em DTO explícito, sem corpo de artigo, preço ou atributos privados; nomes empresariais e produtos preservados. No-store. SearchBar envia locale, cancela debounce e invalida resposta antiga ao trocar query/idioma, usa excerpt e labels traduzidos, corrige IDs ARIA e seleção de itens fora dos cinco visíveis. NavbarSearch mantém formulário atual, sem novo dropdown. Novos testes RSpec; CI e teste visual pendentes.

## PDR 027 — cards de busca e favoritos
- 46 mensagens para cards empresa/produto, favoritos, contagens, cobertura e CTAs. Intl para notas, contagem e preço BRL; nomes, endereço, IDs, planos e ações preservados. Card default não inventa mais parcelamento 10x sem juros; só mostra termos presentes e respeita price_mode (como compacto). Labels dinâmicos de cobertura, condições e categorias permanecem originais quando não traduzidos. Ainda pendem validação visual, acessibilidade com flags, cards de review e demais superfícies de favoritos.
