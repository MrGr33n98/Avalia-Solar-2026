"""Internal deterministic runtime adapter for audit & proposal preparation."""
from __future__ import annotations

from typing import Any, Dict, List

from cli_anything.avalia.runtimes.base import BaseRuntimeAdapter, RuntimeResult


class InternalRuntime(BaseRuntimeAdapter):
    executor_name = "internal"

    def discover(self) -> Dict[str, Any]:
        return {"executor": self.executor_name, "available": True, "headless_supported": True}

    def health_check(self) -> Dict[str, Any]:
        return {"executor": self.executor_name, "healthy": True, "mode": "in_process"}

    def run_task(
        self,
        brief: Dict[str, Any],
        agent_token: str | None = None,
        timeout_seconds: int = 120,
        capabilities: List[str] | None = None,
    ) -> RuntimeResult:
        task = brief.get("task", {})
        return RuntimeResult(
            executor=self.executor_name,
            status="succeeded",
            proposal={
                "task_id": task.get("id"),
                "department": task.get("department"),
                "mode": "proposal_ready",
                "requires_human_review": True,
            },
            logs_excerpt=f"Internal runtime evaluated task #{task.get('id')} ({task.get('department')}).",
        )

