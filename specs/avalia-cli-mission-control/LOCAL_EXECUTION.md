# Mission Control — isolated execution pilot

Scope: exact approved typed operations listed in TYPED_ADAPTERS.md; local pilot only. Existing agent claim, heartbeat, submit, proposal review and preview contracts remain unchanged. The operator, never the agent, explicitly approves the displayed digest and applies it in one transaction. The task moves to done only with a persisted receipt. The existing board shows done. A timeout is ambiguous: query execution-show, do not blindly retry.

## Local prerequisites
- Isolated development database and local API on 127.0.0.1:3001, never a production database or real integrations.
- Run migrations and regenerate schema via Rails. All previous mission flags plus MISSION_CONTROL_LOCAL_APPLY_ENABLED=true. Default off; production Rails environment cannot enable this endpoint.
- Explicit server configuration MISSION_CONTROL_OPERATOR_USER_ID and MISSION_CONTROL_OPERATOR_ADMIN_ID must bind one authorized User to the intended AdminUser. Never infer linkage from email. No operator credentials in an agent environment.
- Use a dedicated local AdminUser with password and an independent randomly generated Base32 TOTP seed (at least 160 bits, 32 Base32 characters) in the server secret MISSION_CONTROL_LOCAL_OTP_SECRET. Enroll that seed into the human operator's authenticator out of band. Do not copy existing legacy AdminUser secrets, commit the seed, or expose it to agents. The seed is required on the server; the one-time code and password are prompted interactively.

```sh
avalia mission plan-show 7
avalia mission plan-apply 7 --digest EXACT_DIGEST --reason "Reviewed exact diff"
avalia mission execution-show 7
avalia mission board --status done
```

The preview remains a preview, not an execution authorization. Each apply requires fresh password and a consumed TOTP. The last accepted timestamp is stored under an AdminUser row lock; no secret is stored in the database by Mission Control. Missing/invalid seed denies execution. The existing Devise MFA schema is inconsistent and is not altered or treated as proof of enrollment by this local pilot. Locks, version, digest, review, expiry and record snapshot are rechecked; unexpected Company field normalization aborts. A unique receipt and done event are committed atomically with the Company update. Receipt lookup is read-only. Cache invalidation and post-commit jobs are not reversible and must be isolated. Do not use update_columns to bypass domain validations.

## Remaining release blockers
CI and migration validation; full callback and external effects audit; distributed throttling and authentication audit; real staging identity and secure transport; compensation design; agent runtime integration and callback hardening; other typed adapters, full ActiveAdmin parity and interactive TUI execution screen. No production rollout or generic command runner. This is not a claim of complete enterprise coverage.


## Validation and TUI
The execution tests now run in the explicit Python CI selection; Rails request contracts cover real enrolled TOTP, wrong password, replay, stale snapshot, committed receipt, and done. These are test-environment credentials only. TUI Execuções tab: R reads receipt, A explicitly reviews and applies with the full digest and MFA on a local interactive terminal. Agent brief command reads the assigned task description with the existing scoped token; agents must still run in an isolated environment. This is a transport contract, not native Claude Code/Antigravity process orchestration.
