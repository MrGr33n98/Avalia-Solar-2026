# Jornadas, estados e recuperação
## J01 — comprador via IA (MVP)
1. Pergunta sobre solar na cidade; host chama discovery read.
2. Agente mostra empresas verificadas e lacunas de evidência; usuário seleciona.
3. Qualificação mínima, draft RFQ, resumo de empresas, dados e finalidade.
4. Usuário autentica, confirma envio em superfície confiável; servidor consome approval ligado a digest/tenant/actor/expiry.
5. Recebe RFQ ID e recibo; fornecedor responde; status pending sem inventar horário.
6. Usuário lista, compara versões e negocia; agenda slot confirmado.
7. Seleciona proposta após preview explicando fechamento das alternativas; estado selected, handoff para contrato. Nenhuma cobrança.
## J02 — fornecedor
Onboarding/KYB conforme etapa, perfil e cobertura, capacidade de RFQ autorizada; inbox; recusar ou preparar proposta; publicar versão imutável; responder alteração em nova versão; confirmar disponibilidade e executar contrato. SLA expirado gera status, não aceite automático.
## J03 — contratação e pagamento (F3/F4)
Usuário abre contrato, confirma partes/valor/escopo, assinatura por mecanismo escolhido, validação server-side e recibo. Em seguida, checkout autorizado para ordem e valor exato; PSP coleta método/SCA quando aplicável; webhook confirma liquidação; projeto acompanha execução. Se pagamento falhar ou expirar, exibir pending/failed e retry seguro com mesma chave.
## J04 — pós-venda
Consultar milestones, evidência de instalação/homologação, solicitar suporte/cancelamento; fornecedor confirma execução; aprovação humana e verificação financeira antes de repasse; reembolso parcial/total, contestação e revisão. Nunca marcar concluído por texto de IA.
## J05 — B2B / serviços e produtos
C&I: comprador com poderes de representação e aprovação corporativa; escopo, anexos, prazo, impostos e contrato sob negociação. SKU: catálogo/preço/estoque/frete/returns via merchant e checkout próprio somente se elegível. Não misturar RFQ com carrinho retail.
## J06 — falhas
Token expirado/revogado → reautenticar, não executar. Proposta alterada → 409, repreview e aprovação nova. Slot ocupado → sugerir slots reais. Host sem UI → link assinado de curta duração para web. Provedor indisponível → pending/retry; sem sucesso falso. Duplicação de retry → mesmo recibo. Cancelamento durante pagamento → consultar PSP, aplicar regra transacional; não compensar cegamente.

## Máquina de estados proposta
~~~mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted: approval
    Submitted --> AwaitingProposal
    AwaitingProposal --> Negotiating
    Negotiating --> Selected: version + approval
    Selected --> ContractPending
    ContractPending --> Signed: verified signatures
    Signed --> PaymentPending: optional eligible checkout
    PaymentPending --> Paid: verified provider event
    Signed --> InProgress: contract without platform payment
    Paid --> InProgress
    InProgress --> Completed: evidence
    Draft --> Cancelled
    AwaitingProposal --> Cancelled
    ContractPending --> Cancelled
    PaymentPending --> Failed
    Failed --> PaymentPending: authorized retry
    Paid --> Disputed
    Disputed --> Refunded: verified PSP
~~~
Estados são visão composta, não substituir estados existentes do MarketplaceProposal/Project. Cancelamentos após assinatura passam por política contratual e direitos legais; não são transições livres. Payment state e fulfillment state independentes.
## Histórias essenciais
US01 como comprador encontro fornecedores reais (R01); US02 aprovo exatamente quem recebe dados (R03–04); US03 comparo versões (R05–07); US04 agendo sem conflitos (R08); US05 escolho sem aceitar contrato involuntariamente (R09–10); US06 pago com valor e destinatário explícitos (R11); US07 acompanho execução (R12–13); US08 como fornecedor gerencio RFQ e proposta (R05); US09 como suporte rastreio incidentes sem expor PII (R15); US10 como agente externo uso capacidades autorizadas e fallback (R14, R19).

