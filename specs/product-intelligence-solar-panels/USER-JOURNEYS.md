# User journeys e UX — Painéis A++
Proposta, não homologação. Referência: PRD, RF-04 a RF-15. Reutilizar shell, cards compactos, Dialog, BannerSlot e design tokens existentes.

## J01 — descoberta e comparação (visitante)
1. Entra em Painéis Solares, pesquisa modelo/marca ou aplica potência/tecnologia.
2. Backend atualiza resultados, facetas e total; chips removíveis mostram estado; URL restaura seleção. No PWA, sheet permite revisar e aplicar, com botão de resultados e limpar.
3. Seleciona 2–4 cards; tray mostra nomes, contagem, remoção e CTA Comparar; 5º produto não entra sem remover outro.
4. Modal abre com Ads identificado acima do título, identidades de produtos e toolbar; foco inicial no título/primeira ação, fechamento restaura foco; acordeões inicialmente fechados.
5. Expande um critério, vê dados, unidade, condição e status; consulta explicação ou fonte; ausência é “Não informado”. Modo diferenças validadas exclui linhas sem evidência; vazio orienta voltar a Todos.
6. Fecha sem perder seleção, pesquisa ou filtros. Não é necessário login para comparar.
Sucesso: encontra e compara sem regressão de navegação. Eventos candidatos: technical_filter_applied, product_compare_added, product_compared, product_specs_expanded. Exposição não é intenção comercial.

## J02 — prioridade e alternativas
1. Usuário abre “O que importa para você?”; opções: Sem preferência, Potência, Eficiência, Garantia, Dimensões, Tecnologia.
2. Escolhe uma prioridade opcional; grupos relevantes passam à frente, sem esconder demais critérios; explica motivo e permite limpar.
3. Abre “Ver alternativas” de um produto. Resultados da família com atributos relevantes disponíveis; exibir motivo e limitações, não afirmar superioridade, compatibilidade ou estoque.
4. Usuário adiciona alternativa se houver vaga, ou escolhe explicitamente qual produto substituir. Se não houver alternativas elegíveis, retorna estado vazio com filtros editáveis.
Sucesso: refinamento reversível. Eventos: comparison_priority_selected, alternative_product_viewed, product_compare_added. Não alterar ranking de empresas.

## J03 — validação técnica e garantia
1. Expande Garantias: duração do produto distinta de garantia de potência.
2. Visualiza pontos documentados (ano, percentual retido), tabela acessível e origem; sem projeções inventadas; condições incompatíveis sinalizadas.
3. Abre evidência e datasheet; viewer carregado sob demanda, com revisão/idioma quando existentes.
4. Se PDF indisponível/revogado, informa indisponibilidade e mantém comparador funcional. Oferecer abertura externa apenas para URL aprovada; registrar abertura separada de download confirmado.
Sucesso: consumidor consegue conferir origem. Eventos: specification_source_opened, datasheet_opened; download confirmado somente com evidência técnica do evento.

## J04 — salvar e compartilhar
1. Seleção válida: botão Compartilhar copia link com IDs públicos; não inclui identidade, sessão, região privada ou preferências.
2. Receptor abre mesma ordem de produtos ativos; se um ficou inativo, explica indisponibilidade e permite editar sem divulgar dados restritos.
3. Salvar solicita login se necessário (apenas para salvar), preserva seleção no retorno autorizado; salva uma shortlist por usuário, sem duplicata por repetição.
4. Usuário retorna em área canônica de favoritos/salvos após inventário, reabre, edita ou exclui. Outro usuário não acessa registro privado.
Sucesso: comparação recuperável, sem vazamento. Eventos: comparison_saved, comparison_shared após ação efetiva.

## J05 — descoberta comercial / RFQ
1. Após comparar, usuário escolhe Encontrar fornecedores. Abre sheet com relações CompanyProduct autorizadas; região é selecionada explicitamente, sem exigir geolocalização.
2. Vê fornecedores reais, mercados conhecidos, disponibilidade/preço apenas se confirmados. Se não houver fornecedores, oferece voltar ao catálogo; não inventar empresas ou CTA indisponível.
3. Escolhe fornecedor e produto/variante; revisa necessidade, quantidade opcional, contato e finalidade; aceita compartilhamento quando aplicável.
4. Confirma envio; backend valida autorização e idempotência, persiste contexto produto/variante/empresa e retorna ID. Erro mantém formulário e permite retry seguro. Clique WhatsApp é só contato, não RFQ aceito.
5. Empresa recebe solicitação no fluxo existente autorizado; usuário acompanha pelo canal existente quando disponível.
Sucesso: RFQ aceito e auditável, não venda. Eventos: supplier_discovery_opened, supplier_profile_viewed, product_quote_started, product_quote_submitted (server), product_whatsapp_clicked.

## J06 — curadoria e operação
1. Curador registra fonte/direitos, carrega lote autorizado, roda dry-run.
2. Relatório aponta conflitos, chaves desconhecidas, famílias sem variantes e dados ausentes. Revisão manual resolve ou mantém quarentena.
3. Lote aprovado é aplicado por comando autorizado, com checkpoint, idempotência e auditoria. Reexecução não duplica.
4. Revogação de fonte ou correção de documento invalida projeções e caches; rollback preserva alterações posteriores e trilha.
Sucesso: nenhuma entrada inválida publicada. Métricas operacionais não viram Buyer Intent.

## J07 — anúncio contextual
BannerSlot existente acima do título, disclosure visível; swipe/setas quando múltiplos. Campanha ausente ou falha não impede comparação. Clique externo não altera seleção, preferência ou ranking; impressão somente conforme regra de visibilidade vigente. Atribuição Ads separada de intenção técnica. Sem autoplay no modal como meta de design a validar.

## Geometria e comportamento
| Elemento | Desktop | PWA |
|---|---|---|
| Modal | max 1280px, 90dvh | fullscreen 100dvh |
| Header | 52px / título 22–24px | 48px / título 18–20px |
| Ads | 15:2 | creative mobile ~3:1, sem corte |
| Identidade | 100–120px, imagem 80–96px | 96–112px, imagem 52–64px |
| Acordeões/linhas | 40–44/36–40px | 44–48/44px |
| Tipografia | 13px técnico, 12px meta | 12–13px técnico, 11–12px meta |
| Gap/padding | 8–12/16px | 8/12px |
| Footer | 56px | 60–64px + safe area |
Usar tokens existentes; validar toque 44×44, foco, contraste, reduced motion. Duas colunas legíveis no mobile; três/quatro em scroll local com primeira coluna fixa. Header/identidade sticky não devem consumir área útil excessiva; validar em viewport pequena. Sem scroll global horizontal, sem sobreposição entre footer modal e footer PWA.

## Estados e microinterações
loading/skeleton sem deslocamento; empty com ação contextual; error com retry; stale request descartado; missing sem zero; unverified sem badge de vencedor; conflito com fonte; produto removido com feedback; opção indisponível explicada; salvar/compartilhar com feedback acessível; ads fail-open. Componentes existentes antes de novos primitives. Não usar urgência falsa ou bloquear a pesquisa para capturar contato.