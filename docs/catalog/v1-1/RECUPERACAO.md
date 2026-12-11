# Recuperação do catálogo bloqueado — classificação por evidência (plano v2)

Gerado por `avalia products solar-panels recovery-report`. O texto dos datasheets locais foi lido apenas
para verificar se a evidência EXISTE; nenhum valor técnico foi extraído, interpolado ou preenchido.

| Grupo | Itens | Recuperável com evidência já disponível | Decisão humana de identidade | Exige novo documento |
| --- | ---: | ---: | ---: | ---: |
| Conflitos de identidade (variantes) | 175 (33 famílias) | — | 175 | — |
| Famílias sem eficiência por classe | 910 (874 + 36 sem eficiência de família) | 433 | — | 477 |
| Quarentena | 1.444 | 130 | 13 | 1.301 |

Detalhe:
- **175 conflitos**: 100 → datasheet cita o fabricante detectado (reatribuir; a entidade informada é revenda);
  37 → grafias da mesma marca (ex.: Q Cells/Qcells → alias); 23 → potência citada no datasheet
  (confirmar a classe); 15 → potência não encontrada no datasheet.
- **910 famílias**: 433 têm tabela de eficiência no datasheet, não alinhada por classe → transcrição
  manual com revisão dupla; 477 não citam eficiência → precisam de outro datasheet.
- **1.444 quarentenas**: 1.042 sem PDF; 52 com PDF sem texto (imagem — OCR exige revisão humana);
  172 com PDF que não cita o campo faltante; 130 com PDF que cita o campo → transcrição manual;
  13 de identidade; 1 valor inválido na fonte.

Potencial máximo recuperável sem nova coleta: 175 (decisão) + 433 famílias (variantes por classe) + 130
itens — sempre via revisão humana, nunca por inferência.

## Método e regras (reprodutível)

```bash
avalia products solar-panels recovery-report --plan <plano-v2> --package <pacote-v2> \
  --extraction-report catalog-variant-extraction-report-v1-1-20261210.jsonl --pdfs-dir <pdfs> --output <novo-dir>
```

- Conflito de marca: procura o fabricante detectado e a entidade informada no texto do datasheet (nome
  normalizado, sem sufixos societários); grafias da mesma marca viram proposta de alias.
- Eficiência: palavra-chave no início de palavra (`efficiency`, `eficiência`, `Wirkungsgrad`, `rendement`,
  `η`) — "coefficient" não conta.
- Quarentena: a causa primária é a que de fato quarentena o item (valor inválido/ilegível/divergente,
  identidade), não a faixa de família que apenas explica o campo ausente.
- Saída nunca sobrescreve; `SHA256SUMS` e hashes de entrada em `summary.json`.
