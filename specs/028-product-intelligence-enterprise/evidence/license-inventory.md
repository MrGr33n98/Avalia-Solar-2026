# PI-06 / PI-07 / PI-08 — inventário de fontes e termos

Consulta de fontes oficiais em 2026-12-01. Esta revisão registra disponibilidade e condições visíveis; não substitui validação jurídica do uso concreto nem autoriza coleta, armazenamento ou redistribuição nesta branch. Nenhum dataset foi baixado.

| Fonte | Evidência oficial observada | Limite para esta implementação | Estado |
| --- | --- | --- | --- |
| ETIM Classification Model | ETIM publica o modelo sob Open Data Commons Attribution License 1.0 (ODC-By): uso, cópia, redistribuição e adaptação com atribuição e preservação dos avisos. O idioma base English é aberto; as versões locais variam e pt-PT requer associação nacional. | O pack não decide classe/atributo, versão nem contrato para pt-BR. Não copiar tradução nem gerar fixture de dados sem selecionar versão e registrar a atribuição exigida. O modelo de classificação não comprova os valores técnicos de um produto. | Termo identificado; integração/fixture pendentes. |
| ENERGY STAR Certified Products | EPA oferece datasets e API SODA, informa atualização diária e encoraja seu uso por desenvolvedores. A marca ENERGY STAR é registrada; associação do selo às entradas certificadas requer permissão da EPA. | Não foi selecionado dataset compatível com o catálogo solar desta story, nem registrada licença/condição de snapshot e redistribuição para o dataset escolhido. Não exibir o selo/logotipo sem autorização. | API identificada; dataset e permissões de marca/redistribuição pendentes. |
| California Energy Commission Solar Equipment Lists (CEC SEL) | CEC publica listas e informa que dados submetidos por fabricantes não são confirmados pela CEC; inclusão não equivale a endosso. O site também proíbe uso do selo/logotipo sem permissão. | A página/condições consultadas não especificam uma licença aberta para redistribuir snapshots das listas. Não baixar, persistir ou republicar até obter termos explícitos para a finalidade do produto. Tratar origem e grau de verificação como evidência, não como garantia de segurança/desempenho. | Fonte encontrada; licença de reutilização do dataset pendente. |
| NREL System Advisor Model (SAM) | Manual oficial diz que o modelo SAM pode ser usado para qualquer finalidade e veda uso dos nomes DOE/NREL/Alliance para endossar produtos/entidades. | A permissão se refere ao software/modelo SAM, não prova licença de dados de catálogo ou de terceiros usados pelo modelo. Nenhum adaptador/fonte de cadastro foi identificado. | Software observado; sem autorização de dataset para PIM. |

## Fontes oficiais

- ETIM, [licença do modelo](https://www.etim-international.com/classification/license-info/) e [política de releases/idiomas](https://www.etim-international.com/classification/release-policy/).
- EPA ENERGY STAR, [produto e APIs](https://www.energystar.gov/products/productstr), [API User Essentials e uso da marca](https://www.energystar.gov/products/spec/energy_star_api_user_essentials_pd) e [recursos de desenvolvedor](https://data.energystar.gov/stories/s/Developers/me9a-5y43).
- CEC, [Solar Equipment Lists](https://www.energy.ca.gov/programs-and-topics/programs/solar-equipment-lists), [FAQ oficial](https://www.energy.ca.gov/sites/default/files/2026-01/SEL_FAQs_ada.pdf) e [condições de uso do site](https://www.energy.ca.gov/conditions-of-use).
- NREL, [manual do System Advisor Model](https://sam.nrel.gov/images/web_page_files/sam-help-2023-12-17r1.pdf).

## Decisões necessárias antes de avançar

1. Data steward/Legal deve registrar a fonte exata, versão, licença, atribuição, termos de snapshot, retenção e permissão de redistribuição de cada dataset selecionado.
2. Product/Engenharia deve selecionar categorias, campos canônicos, chaves de identidade e versão do catálogo. O ETIM é uma classificação, não fonte de especificações do fabricante.
3. SEO/Marketing deve confirmar eventual uso de marca/selo; para ENERGY STAR, a autorização da EPA para associar a marca não foi obtida.
4. Só depois das decisões, adicionar fixture pequena, reproduzível e compatível com os termos, registrando origem/licença no próprio artefato.
