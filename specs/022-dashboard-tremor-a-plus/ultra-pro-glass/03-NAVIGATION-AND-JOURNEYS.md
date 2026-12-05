# Navegação e jornadas — mapa canônico
Fonte: config/navigation.ts na main, 8 grupos / 29 destinos antes de filtros. IDs abaixo são preservados; labels sugeridos não mudam rota.
| Grupo | ID existente | Label proposta / função |
|---|---|---|
| Visão geral | overview | Início |
| Performance | analytics | Analytics |
| Performance | buyer-intent | Intenção de compra |
| Performance | tracking-attribution | Tracking e atribuição |
| Performance | ranking-performance | Ranking |
| Reputação | reviews | Avaliações |
| Reputação | review-forms | Coletar avaliações |
| Reputação | marketing-widgets | Widgets de reputação |
| Reputação | trust-widget | Widget de confiança |
| Reputação | avalia-badges | Selos Avalia Solar |
| Oportunidades | leads | Leads |
| Oportunidades | live-inbox | Mensagens |
| Oportunidades | ai-assistant | Assistente IA |
| Oportunidades | proposals | Propostas |
| Oportunidades | quote-form | Formulário de orçamento |
| Perfil da empresa | product-general | Informações gerais |
| Perfil da empresa | product-categories | Categorias |
| Perfil da empresa | product-catalog | Produtos e serviços |
| Perfil da empresa | product-downloads | Projetos |
| Perfil da empresa | materials | Materiais |
| Perfil da empresa | media | Fotos e vídeos |
| Perfil da empresa | sector-questions | Perguntas |
| Divulgação | product-banner | Avalia Solar Ads |
| Divulgação | product-sponsored-description | Descrição patrocinada |
| Integrações | integrations | Integração de leads |
| Conta | team-management | Equipe e membros |
| Conta | product-pricing | Plano e assinatura |
| Conta | settings | Configurações |
| Conta | product-support | Suporte e treinamento |
## Shell
Mobile header: marca/contexto empresa, busca única, avatar. Mais na footer abre diretório lateral; não duplicar botão menu no header quando footer disponível, mas oferecer fallback acessível quando teclado, overlay ou viewport o ocultar. Desktop header: empresa, busca, conta; sidebar persistente/recolhível. Tablet usa rail ou drawer conforme espaço. Breadcrumb em profundidade >=2 (ex.: Propostas / detalhe / edição); mobile mostra pai + título, desktop cadeia; não repetir título da aba.
Footer mobile: Início, Leads, Mensagens, Mais; Leads/Mensagens são atalhos intencionais para alta frequência a validar por telemetry. Diretório completo continua acessível: destacar atalhos como links canônicos, não montar outra tela ou ação. Em role/plano oculto, omitir item e recalcular lente; locked segue contrato de upgrade existente. Não incluir IA flutuante dentro da footerbar empresarial nem tocar no FAB público.
Sidebar: uma árvore baseada no registry, um grupo aberto por vez no mobile, grupo ativo aberto ao entrar; desktop preferência de expansão opcional; scroll único, header compacto, conta/plano/troca/logout dentro do diretório sem rodapé gigante. Fechar ao navegar, Esc/backdrop, focus trap e retorno ao gatilho. Menu Mais é drawer, não outra rota. Command Palette único usa visibleTabIds/lockedTabIds, respeita feature guards, pesquisa aliases localizados; Ctrl/Cmd+K apenas uma vez.
## Estado e transições
URL ?tab= é canônica via useDashboardTabState; preservar aliases/deep links e histórico push/replace existente. Subaba, filtros e paginação persistem por workspace/empresa onde seguro; não armazenar dados sensíveis em URL/localStorage. Drawer/modal volta antes de trocar aba quando apropriado; proteger edição suja. Scroll retorna a âncora/posição ao voltar, nova aba começa no topo. Troca de empresa limpa contexto e valida permissão; nenhuma resposta do tenant anterior é exibida.
## Jornadas e ações preservadas
| Fluxo | Sequência | Aceite |
|---|---|---|
| Operacional | Início > ação prioritária > destino > concluir > retornar | contexto e CTA real |
| Leads | Início/Leads > filtros > detalhe > mensagem/proposta > status | mesmos registros, histórico e permissões |
| Reputação | Mais > Reputação > avaliações/coleta > QR/convite > resultado | responder, copiar, compartilhar, formulário e embed |
| Analytics | Início > gráfico > Analytics > filtros > exportar | mesmo escopo/período e CSV |
| Atribuição | resumo > expandir > workspace > modelo/UTM/jornada | preserva modelo, fontes e detalhes |
| Buyer Intent | sinais > segmento > conta > evidência > ação | sem alterar score ou inferir conversão |
| Ranking | posição > benchmark > evidência > metodologia | fontes e estados preservados |
| Catálogo | perfil > produto/serviço > editar > publicar/arquivar | limites e moderação preservados |
| Projetos/materiais | listar > criar/upload > prévia > moderação > arquivar | progresso, erro e recuperação |
| Propostas | lead elegível > wizard > PDF > revisar/enviar | gating, dados e rascunhos |
| Conta | equipe/plano/configuração > ação > confirmação | autorização e checkout intactos |
| Integrações | configurar > validar > status/retry | segredos nunca em UI pública/log |
Cada fluxo exige comparação antes/depois por role, plano e estado. Não converter qualquer tela em wizard obrigatório.
