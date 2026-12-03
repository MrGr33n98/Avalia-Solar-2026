"""Base runtime contract with strict credential isolation."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import Any, Dict, List

BLOCKED_ENV_PREFIXES = (
    "AVALIA_MISSION_OPERATOR",
    "RAILS_MASTER_KEY",
    "DATABASE_URL",
    "POSTGRES_",
    "REDIS_",
    "SPACES_",
    "AWS_",
    "STRIPE_",
    "BETTER_AUTH_",
    "NEXT_SERVER_ACTIONS_",
    "MISSION_CONTROL_LOCAL_OTP_SECRET",
    "MISSION_CONTROL_OPERATOR",
    "SSH_",
)


@dataclass
class RuntimeResult:
    executor: str
    status: str  # succeeded | manual_handoff_required | failed | timed_out | cancelled
    proposal: Dict[str, Any] | None = None
    logs_excerpt: str = ""
    cost_cents: int = 0
    tokens_used: int = 0
    error_message: str | None = None
    metadata: Dict[str, Any] = field(default_factory=dict)


class BaseRuntimeAdapter:
    executor_name: str = "base"

    @staticmethod
    def sanitized_env(agent_token: str | None = None) -> Dict[str, str]:
        """Strip all operator, DB, SSH, MFA, and billing credentials from subprocess env."""
        clean: Dict[str, str] = {}
        for k, v in os.environ.items():
            upper = k.upper()
            if any(upper.startswith(prefix) for prefix in BLOCKED_ENV_PREFIXES):
                continue
            if "SECRET" in upper or "PASSWORD" in upper or "PRIVATE_KEY" in upper:
                continue
            clean[k] = v
        if agent_token:
            clean["AVALIA_MISSION_AGENT_TOKEN"] = agent_token
        return clean

    def discover(self) -> Dict[str, Any]:
        raise NotImplementedError

    def health_check(self) -> Dict[str, Any]:
        raise NotImplementedError

    def build_context_pack(self, brief: Dict[str, Any], capabilities: List[str] | None = None) -> Dict[str, Any]:
        return {
            "schema_version": 1,
            "executor": self.executor_name,
            "task": brief.get("task", {}),
            "assignment": brief.get("assignment", {}),
            "allowed_capabilities": capabilities or [],
            "security_boundary": {
                "direct_db_access": False,
                "operator_credentials": False,
                "mutation_authority": False,
                "output_contract": "Submit typed JSON proposal only via `avalia mission agent-submit`.",
            },
        }

    def run_task(
        self,
        brief: Dict[str, Any],
        agent_token: str | None = None,
        timeout_seconds: int = 120,
        capabilities: List[str] | None = None,
    ) -> RuntimeResult:
        raise NotImplementedError

    def cancel(self) -> bool:
        return False

