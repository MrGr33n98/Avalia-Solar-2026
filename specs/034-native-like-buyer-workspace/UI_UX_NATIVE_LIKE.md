# Spec 034 — UI/UX native-like

As referências (Astryx Shell Nav / Order Detail / Searchable Table, IBM Carbon, Swiss Design, Premium Compact UI v2 da Spec 032) servem só para orientar composição e densidade. A identidade visual continua sendo a do Avalia Solar.

## Geometria

| Elemento | Meta |
|---|---|
| Grid / gaps | 4 px; 4, 8, 12, 16, 24 |
| Padding | mobile 12–16; desktop 20–24 |
| Sidebar | 232–240 px expandida; 64–72 px recolhida |
| Lista de propostas | 280–320 px quando o container útil comportar |
| Radius | 8–12 px |
| Header contextual | 56–64 px |
| Avatar | 36–48 identidade; 24–32 tabela; logo oficial com `object-contain` e iniciais de fallback |
| Toque | 44 × 44 px preferencial |
| Tipografia | título 18–24/600; seção 14–16/600; corpo 14–15; metadata 12–13; KPI 20–28 tabular |
| Motion | 120–200 ms, respeitando `prefers-reduced-motion` |

## Composição adaptativa (medir o container útil, não a tela)

| Largura útil | Composição |
|---|---|
| < 600 | Navegação progressiva: lista → detalhe → ação. Header com voltar. Bottom nav, exceto no chat imersivo. |
| 600–1023 | Lista ou detalhe; contexto em drawer. |
| ≥ 1024 | Sidebar + lista + detalhe (`min-w-0`). Painel de contexto só acima de ~1280 úteis; abaixo disso, drawer. |

## Regras

- Valores monetários, datas, números, sinais e unidades usam `whitespace-nowrap` e `tabular-nums` e nunca quebram por dentro.
- Quando não cabe, a composição muda (stack, drawer, scroll interno acessível). Não se reduz a fonte.
- Light e dark mode usam tokens, nada de hex solto.
- Sem UI mockada e sem CTA inerte: cada botão tem ação real ou não aparece.
- Os inputs no mobile usam ≥ 16 px para evitar o zoom do iOS.

## Chat imersivo (mobile)

```
┌──────────────────────────────┐ safe-area-top
│ ← [logo] Empresa      ⋯      │ 56 px header
│ [AS-123] [AS-124]  ›         │ 36–44 px propostas vinculadas
├──────────────────────────────┤
│                              │
│  timeline (único scroll)     │ flex-1 min-h-0
│                              │
├──────────────────────────────┤
│ 📎 [ textarea 44→160 ]   ➤   │ composer + safe-area-bottom
└──────────────────────────────┘
```

A bottom nav global fica oculta enquanto a conversa estiver aberta. O voltar retorna à proposta de origem.
