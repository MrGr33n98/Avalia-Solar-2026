# Spec 028 — Product Intelligence Enterprise

## Objetivo

Implementar o pack `docs/Avalia-Solar-Product-Intelligence-Documentation-Pack/avalia-product-intelligence-pack`, preservando origem, identidade, unidade e autorização dos dados de produto. Este arquivo e seus anexos são a evidência versionável do trabalho; o pack em `docs/` está fora do controle Git pelas regras atuais do repositório.

## Estado desta branch

Implementação parcial. PI-03 recebeu correção no fluxo de escrita roteado pelo dashboard e testes de regressão. PI-01/02 têm inventário parcial. As demais stories ainda não têm evidência suficiente para serem marcadas como concluídas. O score de conclusão do pack não é 100%.

## Escopo e limites

- Reusar `Product`, `Brand`, `CompanyProduct`, `ProductOffer`, `SpecTemplate`, `ProductSpecification`, `BuyerIntentActivity` e os serviços MCP existentes.
- Não gerar catálogo, preço, estoque, certificação, compatibilidade, avaliações ou métricas fictícias.
- Não importar ou publicar fonte sem licença/termos aprovados e lineage por atributo.
- Não ativar flags, executar deploy, indexar cohort, enviar eventos de produção ou alterar contratos externos.
- Migrations, novos agregados de dados e novos fluxos públicos dependem da decisão de design e dos gates descritos no pack.

## Aceite desta fatia PI-03

- `false` obrigatório permanece distinto de `null` e é gravado pelo endpoint real de dashboard.
- Zero é aceito; decimal inválido, boolean permissivo, inteiro fracionário, chave ausente/desconhecida e chave ambígua são rejeitados.
- O lote de especificações é atômico e uma falha de especificação também reverte a criação/edição do produto.
- Unicidade produto-template e escala decimal usam constraints já existentes no schema.
- RSpec focado passa no banco de teste isolado.

## Decisões ainda abertas

Identidade canônica e variantes; fonte de verdade e licenças; evidência/confiança por atributo; regras de compatibilidade; papéis de curadoria; retenção/consentimento de eventos; autorização e entitlement de insights privados; elegibilidade SEO; SLO, staging e aprovação de release. Não há decisão de stakeholder registrada para esses itens.
