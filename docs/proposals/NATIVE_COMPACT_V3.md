# Proposal Studio Native Compact V3 — RCA, PRD e gates

Base: main dda75db (commit intermediário da branch V3). Referências efetivamente consultadas: AGENTS.md, AB0-1-front/AGENTS.md, Spec 034 UI_UX_NATIVE_LIKE e COMPACT_PROPOSALS_GAP_AND_GATES, DASHBOARD_PHASE_EXECUTION_GUIDE. Skills nomeadas em .antigravity/skills retornaram 404; não instaladas nem executadas. Astryx como referência de composição, não runtime adicional. Sem execução do CLI Astryx doctor neste ambiente.

## Escopo
- DetailsPane: nove instâncias Switch compact; alvo 48×48, trilho 44×24; grupos de campos por categoria, descrição e obrigatoriedade preservadas; sem mutar versão publicada via campos de edição.
- Rail horizontal de oito abas, teclado Home/End/setas, scroll local para aba ativa e posição por aba em memória.
- Header progressivo no mobile, ação Criar nova versão em menu contextual (desktop mantém acesso direto); compactação de títulos, métricas e seções; modelo PDF como linha, não banner.
- Data de validade contida e aviso de prazo encerrado sem mutar status do domínio.
- Sem dependências novas, alterações de API, schema, permissões, fluxo de PDF externo, notas internas, publicação ou footerbar glass. O shell já reserva padding inferior; não duplicar safe-area sem medir.
## Aceite
Jest e Playwright: oito abas, keyboard, campos readonly, switches 48/44×24, sem overflow em 320–1440. Testes adicionados, resultados pendentes. Não assumir CI verde ou 35–50% de redução sem medir. Verificar iOS Safari/PWA real, Android, zoom, três temas, contraste, notas internas privadas, salvar/erros, upload/visualizar/publicar, voltar, drawer, versão e deep links. Preservar todos os dados. Auditoria completa de todos os drawers, alinhamento global/per-proposta e ajustes residuais de tema e safe-area pendentes. Rollback por revert da PR, sem migrations.
