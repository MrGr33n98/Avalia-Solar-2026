# Traceability and execution protocol
All rows planned, not accepted. Each gap must be closed by linked requirements, tasks and tests; no mark as resolved without evidence.

| Gap | Requirements | Tasks | Tests/gates |
|---|---|---|---|
| G01/G02 | R04,R14 | T06,T08,T13 | Q01–Q03,G03 |
| G03/G04 | R11,R15 | T01,T02,T32,T34,T36 | Q18,Q22,G01,G07 |
| G05 | R09,R10,R12 | T21,T26,T29 | Q14,Q15,G05 |
| G06 | R05,R07 | T04,T18,T19 | Q10,Q12,Q15 |
| G07/G20 | R02,R06,R18 | T04,T06,T17 | Q02,Q03,Q11 |
| G08 | R08 | T20,T22 | Q13,G05 |
| G09 | R12,R13 | T26,T29,T35 | Q14,Q28 |
| G10 | R01,R14 | T07,T13,T24 | Q24,Q27 |
| G11/G12 | R10,R11 | T25–T28,T31–T34 | Q15–Q20,G06,G07 |
| G13/G18 | R14,R20 | T40–T48,T52 | Q24,Q35,G08 |
| G14 | R04,R11 | T09,T11,T34 | Q07–Q09,Q19 |
| G15 | R06,R19,N03,N04 | T14,T22,T51 | Q26,Q29,Q30,G09 |
| G16 | R03,R04,R17 | T08,T11,T16,T52 | Q04–Q06,Q33 |
| G17 | R13 | T35,T37,T38 | Q21,Q23,Q28 |
| G19 | R15,N01,N02,N05,N06 | T49,T50,T53 | Q31,Q32,G09 |

## Backlog estimate verified from 10_TASKLIST.md
54 tasks, 458 preliminary story points: F0 28; F1 92; F2 63; F3 53; F4 102; F5 75; cross-cutting 45. Not calendar effort, cost or delivery promise. MVP F0–F2 = 183 SP before cross-cutting; split and re-estimate after discovery. No work completed by documentation.

## Agent implementation prompt
Read README and every linked normative document before editing. Inspect current main and existing code/tests, reconcile drift, and record actual route/schema/ownership/flag evidence. Work on a new implementation branch per phase; never implement on this backlog branch. Start F0 in read-only; present containment plan for G03/G04 to human owner before changing production. No mock success, fallback user, raw money token, unattended signature or payout. Reuse domain code; reject duplicate domain models unless ADR justifies. For each task, write failing test, minimal change, refactor, run scoped tests and CI, record evidence and update traceability. Require independent reviewer for financial and authorization changes. Do not assume host permission from public documentation, or enable flags prematurely. Do not merge/deploy without explicit gate approvals. Stop on P0, disclose blocker, and preserve state. Never use real user/financial data as test fixtures.

## First sprint proposed
T01, T03, T04 in parallel read-only, then T05. T02 containment only with change approval and evidence of actual deployment. After F0 signoff split T06–T16 into small PRs. Pilot on sandbox and explicitly authorized supplier cohort; first goal = one real RFQ through external assistant with confirmed recipients, no duplication, no payment. F2 adds proposal comparison and choice, F3 signature, F4 provider payments. Host adapters can be investigated in parallel but native checkout depends on external approval. Track status TODO/IN_PROGRESS/BLOCKED/IN_REVIEW/DONE, PR, evidence, reviewer, risks, last_updated. No invented progress.

