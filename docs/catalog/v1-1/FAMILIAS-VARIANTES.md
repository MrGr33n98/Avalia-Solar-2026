# Famílias × variantes — execução real (10/12/2026)

Extração R0 nos PDFs (`pdftotext -layout`, 4 primeiras páginas), aplicada às 8.375 linhas com faixa de família:

| Resultado | Famílias |
|---|---:|
| Sem PDF | 4.339 |
| PDF sem texto (imagem) | 650 |
| Linha de classes não encontrada | 413 |
| Só repete a faixa ("410-430 Watt") — não comprova variantes | 815 |
| Sequência parcial ou passo irregular | 104 |
| Potências comprovadas | 2.054 |
| ↳ com eficiência por classe também comprovada → **expandidas** | **1.144 (5.635 variantes, 198 entidades)** |
| ↳ eficiência por classe não comprovada → revisão | 874 |
| ↳ sem eficiência na fonte | 36 |

Plano definitivo v2 `7e2aa6236497e1edc8fd730fced1015a35892cccacc006201de8ba3330d8db39`:
- 17.537 entradas: 11.902 linhas da fonte e 5.635 variantes.
- Aptos (aguardando decisão de marca): **7.740**, eram 2.280 no v1. Inclui 5.460 variantes, de 636 entidades.
- Revisão: 7.209. Quarentena: 1.444 (inalterada). Registros de família preservados: 1.144.

Dados e evidências fora do Git, em `documents/`:
- `catalog-variant-evidence-v1-1-20261210.jsonl` (sha `432c7a58…`);
- `catalog-variant-extraction-report-v1-1-20261210.jsonl`;
- `catalog-plan-v1-1-20261210-definitivo-v2/`;
- `catalog-ingestion-package-v1-1-20261210-v2/`.
