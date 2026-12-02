# Requisitos Funcionais e Não Funcionais

## Requisitos Funcionais (RF-001..RF-010)
- **RF-001 Companies:** CRUD tipado, contatos, área de atuação, SEO, moderação (`approve`/`reject`/`suspend`/`reactivate`), geocodificação, FAQs, materiais, slides, projetos, claims, `PendingChange`, bulk CSV/JSON e rollback.
- **RF-002 Products:** criação, busca/leitura, preço, estoque, status, destaque, ofertas, SEO, arquivamento protegido e bulk.
- **RF-003 Categories:** criação, metadados, hierarquia com prevenção de ciclos (`category.reparent`), publicação e rollback editorial (`CategoryEditorial::PublishRevision` / `RollbackRevision`), bulk.
- **RF-004 Reviews:** fila, análise, aprovação/rejeição via `ReviewDecisionService`, verificação manual via `Reviews::WorkflowService`, moderação de mídia, contestação e destaque. Sem fabricação de avaliações ou alteração de notas.
- **RF-005 Articles & Content:** rascunhos sanitizados, edição, publicação/despublicação, Knowledge Base, `NewsItem`, `Poll`, `LocalizedContentEntry`.
- **RF-006 CRM:** qualificação e contato de `ChatLead` com consentimento LGPD (`change_status!`), `CreatorLead`, `SalesAccount`, `SalesOpportunity`, `SalesTask`, `MarketplaceProposal`.
- **RF-007 Services:** criação, atualização, aprovação e suspensão de `CompanyService`.
- **RF-008 Brands:** criação, atualização de nome, aliases e status de `Brand`.
- **RF-009 Buyer Intent:** diagnósticos somente leitura para os 10 tipos de intenção (`profile`, `pricing`, `alternatives`, `category`, `compare`, `sponsored`, `licensed`, `reference`, `competitive`, `product`), auditoria de eventos ausentes. Sem fabricação de sinais.
- **RF-010 Demais Recursos ActiveAdmin:** leitura paginada com redação de segredos em 100% dos recursos e adapters tipados para banners, billing (R4), usuários (R4), conquistas, Lead Wizard, SEO Landing Pages e ecossistema Reviewer.

## Requisitos Não Funcionais
- Default-deny para operações fora de `Adapters::Catalog`.
- Feature flags default-off (`MISSION_CONTROL_*_ENABLED`).
- RBAC exclusivo no servidor (`BaseController` + verificação de `admin?` + `OperatorUserId`/`AdminId`).
- Rate limiting distribuído via `Rack::Attack`.
- Confiabilidade transacional (`with_lock`, `lock_version`, snapshots e chaves de idempotência).

