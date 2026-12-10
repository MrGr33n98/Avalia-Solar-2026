# Pacote de ingestão V1.1 — preparado para aprovação (10/12/2026)

`import_authorized = false`. Os dados ficam fora do Git, em `documents/catalog-ingestion-package-v1-1-20261210/`; aqui entram só agregados. Os comandos exatos estão no `COMMANDS.md` do pacote.

Gerado por:
```bash
avalia --json products solar-panels package --plan documents/catalog-plan-v1-1-20261210-definitivo \
  --output documents/catalog-ingestion-package-v1-1-20261210 --category-id 78 --category-evidence "<evidência>"
```

## Plano definitivo
- **Plano:** sha `b74f3c4e438a0a3f18e8959a03b61e37079230ca2e427dd1b986eebdfc536f2e`.
- **Entradas:** 11.902 linhas, fonte completa, 30 templates do seed (`solar_panel_seed_contract.json`), snapshot de produção e 9,4 GB de PDFs.
- **Execução:** 3 min 45 s, 215 MB de RAM.

| Disposição | Itens | Critério |
|---|---:|---|
| Apto (técnico) | 2.280 | Só falta a decisão de marca/categoria; specs válidas e potência nominal confirmada na fonte |
| Em revisão | 8.178 | Faixa de família de potência (decisão editorial sobre variantes), conflito fabricante×modelo (734) ou potência×modelo (239) |
| Quarentena | 1.444 | Lacuna ou valor inválido na fonte: eficiência ausente (934), faixa de potência sem eficiência (452), faixa invertida (16), peso com escala inválida (1) |

- **Marcas:** 1.342 entidades declaradas; 501 têm aptos (classe A 259, B 139, C 103). A proposta de cadastro usa só o nome declarado: site, logo e descrição não são inferidos.
- **Categoria canônica:** 78 `paineis-solares`.
  - Única categoria de painéis no snapshot, ativa, `parent_id` 70.
  - O slug é o alias canônico em `AB0-1-front/lib/products/quick-product-categories.ts`.
  - O `FilterQuery` filtra por `product_type`.
- **Templates:**
  - O seed estruturado ganhou `bifacial`, `max_system_voltage_v`, `height_mm`, `width_mm` e `depth_mm`, todos aditivos e não obrigatórios.
  - Todos os atributos do dataset agora têm template.
  - `Spec_Temperature` continua fora do normalizador.
- **Lote de homologação:** 20 itens SoliTek, com 1 decisão de marca. Todos têm 16 specs e PDF íntegro (direitos pendentes).
- **Lotes progressivos:** 23 lotes de até 100 itens (2.260), agrupados por entidade para minimizar decisões por lote.

## Débito técnico P2 — desempenho
O desempenho de 100 itens em 68 s foi aceito para a V1.1 (meta original de 60 s). Hipótese a medir depois: `Category#update_metrics!` por produto. Não bloqueia a release.
