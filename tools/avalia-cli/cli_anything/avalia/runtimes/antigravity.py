"""Antigravity runtime adapter.

Real host inspection confirms `/usr/local/bin/antigravity` is an Electron IDE launcher
without a headless non-interactive task-runner CLI flag. Per §9.3, this adapter
documents the headless limitation, builds a secret-free Context Pack for IDE/manual
handoff, and provides an explicit testable runtime contract.
"""
from __future__ import annotations

import json
import os
import shutil
import tempfile
from typing import Any, Dict, List

from cli_anything.avalia.runtimes.base import BaseRuntimeAdapter, RuntimeResult


class AntigravityRuntime(BaseRuntimeAdapter):
    executor_name = "antigravity"

    def __init__(self, binary_path: str | None = None, handoff_dir: str | None = None) -> None:
        self._binary = binary_path or shutil.which("antigravity")
        self._handoff_dir = handoff_dir or os.path.join(tempfile.gettempdir(), "avalia-antigravity-handoff")

    def discover(self) -> Dict[str, Any]:
        return {
            "executor": self.executor_name,
            "available": bool(self._binary),
            "binary": self._binary,
            "headless_supported": False,
            "limitation": "Installed Antigravity binary is a GUI IDE launcher without headless `-p` runner; uses isolated Context Pack handoff.",
        }

    def health_check(self) -> Dict[str, Any]:
        return {
            "executor": self.executor_name,
            "healthy": bool(self._binary),
            "mode": "context_pack_handoff",
            "headless_supported": False,
        }

    def run_task(
        self,
        brief: Dict[str, Any],
        agent_token: str | None = None,
        timeout_seconds: int = 120,
        capabilities: List[str] | None = None,
    ) -> RuntimeResult:
        # Never embed operator secrets or raw agent tokens inside written context packs.
        context_pack = self.build_context_pack(brief, capabilities)
        os.makedirs(self._handoff_dir, mode=0o700, exist_ok=True)
        task_id = brief.get("task", {}).get("id", "unknown")
        pack_path = os.path.join(self._handoff_dir, f"context-pack-task-{task_id}.json")
        with open(pack_path, "w", encoding="utf-8") as handle:
            json.dump(context_pack, handle, ensure_ascii=False, indent=2)

        return RuntimeResult(
            executor=self.executor_name,
            status="manual_handoff_required",
            logs_excerpt=f"Context pack generated at {pack_path}; submit typed JSON via `avalia mission agent-submit --file proposal.json`.",
            metadata={"context_pack_path": pack_path, "headless_supported": False},
        )

