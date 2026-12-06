# PI-02 — reconciliação de branch, flags e gates

## Base da branch

- Branch isolada: `feat/product-intelligence-enterprise-20261202`.
- Base na criação: `5f15499c7b3561e7329923fbfc1af02a9097a99a`; o merge `530f4b68507c854c6e60b7bac91dc1bb8b69e71a` da PR #269 é ancestral da base.
- A PR #269 está incorporada na base desta branch. O inventário da PR está em `evidence/baseline.md`.
- `origin/main` avançou para `f9dce9176aa2f5b6167559c93657b14ccb8eaccf` durante o trabalho; a branch continua cinco commits atrás. Reconciliar e repetir os gates antes de integrar.

## Flags relacionadas encontradas no código

- `.env.example:236` contém `LOCALIZED_CONTENT_PRODUCT_API_ENABLED=false`. É um gate do recurso preexistente de conteúdo localizado; não habilita a implementação Product Intelligence.
- `.env.example:195-230` lista flags MCP remotas/UI como exemplo. Esses valores não provam a configuração efetiva de nenhum ambiente.
- `Mcp::Ui::ResourceRegistry` usa `MCP_UI_ENABLED` e flags por superfície; o próprio código descreve a UI como desligada por padrão em produção. Não há superfície de Product Intelligence nesse registry.
- `Mcp::Canary::Configuration` exige binding OAuth canônico, fase válida, runtime gates e allowlists de client e subject. Em produção, `required?` também trata a configuração de transporte/prod como gate obrigatório (`configuration.rb:97-172`). `remote_transport_controller.rb:155-223` valida ambiente, host/origin e autorização OAuth.
- O OAuth existente declara `mcp:public:read` e `mcp:company:read`; a busca do código não encontrou `product:insights`, `PRODUCT_INTELLIGENCE` ou `PRODUCT_INSIGHTS`.

## Limites da verificação

- A verificação foi de código e `.env.example`; nenhum ambiente/segredo/runtime de produção foi consultado. Os valores reais de produção e staging são desconhecidos.
- Nenhuma flag, variável de ambiente, allowlist, scope, secret ou configuração foi alterada.
- Nenhum deploy, smoke de staging, canário, publicação de dados ou ativação de feature ocorreu.
- O pack requer decisões de Product, Privacy, Legal/Data Steward e aprovação operacional para definir o contrato privado, fontes/licenças e release. Essas aprovações não foram fornecidas nesta tarefa.

## Conclusão

PI-02 permanece parcial: a base e a PR #269 foram reconciliadas com evidência, e os gates visíveis no código foram inventariados. Não é possível certificar dependências/flags efetivas por ambiente nem aprovar a ativação sem acesso ao runtime e às decisões responsáveis. Não reaproveitar o gate de conteúdo localizado para Product Intelligence.
