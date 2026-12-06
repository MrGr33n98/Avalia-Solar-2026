# Propostas — geometria native-like e diagnóstico de PDF externo (05/12/2026)

## Escopo de apresentação
Variante compact do Switch Radix: botão 48 × 48 CSS px e trilho interno 44 × 24. Nenhuma redução da área interativa nem mudança global. Aplicação nas configurações PDF, pagamento, precificação e digital. Header mobile em duas linhas, lista e filtros compactos, edição sem corte, upload de documentos mais compacto. Preservar rotas, estados, valores, API, backend, RBAC e contratos. Base main isolada da PR #348.

## Diagnóstico PDF externo (código, não homologação em produção)
- Wizard etapa 6 Docs e detalhes > Documentos > Anexar PDF Próprio aceitam PDF em rascunho.
- POST /api/v1/company_dashboard/proposals/:id/versions/:version_id/documents; validação de formato, até 10 documentos por versão, 10 MB padrão configurável, scanner obrigatório em produção, storage privado e trilha de auditoria.
- MarketplaceProposalPolicy: membro ativo pode editar; owner/manager podem publicar e criar versão. A criação parte de uma distribuição de lead elegível (sent/viewed/accepted), não de cliente avulso.
- MarketplaceProposalVersion permite publicação documental sem itens ou condições comerciais públicas se houver PDF anexado; exige total positivo e validade não passada. Wizard valida os mesmos requisitos básicos e permite avançar à etapa 6.
- Comprador tem área Documentos com download autorizado. PDF externo não vira automaticamente dados estruturados ou template principal.
- Não foi comprovada uma jornada de importação independente, nem configuração efetiva do scanner/storage em produção ou app móvel nativo separado.
- Próximo PRD opcional: escolher “Criar proposta” ou “Enviar meu PDF”; escolher lead autorizado, título/valor/validade, upload validado, revisão e publicação explícita; nenhuma extração automática ou envio não consentido. Preservar versão imutável, permissões e auditoria.

## Aceite e gates
Testes Jest e Playwright adicionados: alvo 48px, trilho 44×24px, persistência, botão Editar contido e overflow zero em 320/360/375/390/430/768/1024/1440px. Executar CI, validar Safari/iOS e PWA real, temas e WCAG, preço e pagamento, edição, PDF e preview, medir densidade e performance. Não declarar homologação antes de evidências. A auditoria completa dos demais drawers, detalhes, cálculo da altura do shell e integração com Ultra Pro Glass permanece pendente de validação.

## Evolução entregue nesta PR
- Seleção do formato no diálogo Radix de oportunidade elegível; modo PDF compacto no editor existente, sem novo modelo de domínio. Título, total, validade, destinatário, upload, visualização, remoção, rascunho, revisão e confirmação de publicação. Permissões e validação final continuam no backend. Rascunho pode ser reaberto e alternado para PDF quando não há itens.
- Cliente externo sem distribuição, importação OCR/IA, retomada de upload e progresso percentual real permanecem fora de escopo. Não inventar progresso de rede. Seleção usa input de arquivo nativo do navegador; não afirma integração nativa iOS/Android fora do PWA.
- Gaps: teclado e safe areas reais, retorno de Arquivos/iCloud, VoiceOver, contraste em temas, persistência pós refresh, arquivos grandes e scanner indisponível, testes de upload/erro/retomada, layout das demais abas e integração com shell enterprise. Testes Jest do PDF adicionados; não homologados.

## Wave visualizador
Componente compartilhado de leitura PDF com tela cheia mobile, safe areas, voltar, download e fallback Abrir no navegador. Preview empresarial seleciona qualquer anexo da versão; editor PDF e resumo/documentos do comprador abrem o leitor integrado. URLs são as mesmas rotas autenticadas; sem publicação de arquivos, cache local ou bibliotecas adicionais. Renderização depende do leitor PDF nativo do navegador (especialmente Safari/iOS): não promete paginação, zoom customizado, nem confirmação de carregamento do conteúdo por iframe. Pendente: testes reais de múltiplas páginas iOS/PWA, links expirados, headers/CSP, 401/403, tema e foco, e outras telas do comprador (projeto/concluída).
## Wave 4 — compartilhamento e veracidade
Leitor permite Web Share API ou clipboard do link autenticado do workspace de propostas (não URL do documento). Rascunhos no editor não têm ação de compartilhar. Garantia/payback genéricos foram removidos do preview digital; exibir apenas dados documentados. O leitor nativo do navegador segue com fallback Abrir/Baixar. Motor dedicado multipágina e testes de iOS permanecem pendentes.