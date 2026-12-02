"""Claude Code CLI runtime adapter using verified `claude -p --output-format json` contract."""
from __future__ import annotations

import json
import shutil
import subprocess
from typing import Any, Dict, List

from cli_anything.avalia.runtimes.base import BaseRuntimeAdapter, RuntimeResult


class ClaudeCodeRuntime(BaseRuntimeAdapter):
    executor_name = "claude-code"

    def __init__(self, binary_path: str | None = None) -> None:
        self._binary = binary_path or shutil.which("claude")
        self._active_proc: subprocess.Popen[str] | None = None

    def discover(self) -> Dict[str, Any]:
        return {
            "executor": self.executor_name,
            "available": bool(self._binary),
            "binary": self._binary,
            "headless_supported": True,
        }

    def health_check(self) -> Dict[str, Any]:
        if not self._binary:
            return {"executor": self.executor_name, "healthy": False, "reason": "claude binary not found on PATH"}
        try:
            proc = subprocess.run(
                [self._binary, "--version"],
                capture_output=True,
                text=True,
                timeout=8,
                env=self.sanitized_env(),
            )
            return {
                "executor": self.executor_name,
                "healthy": proc.returncode == 0,
                "version": proc.stdout.strip(),
            }
        except (OSError, subprocess.SubprocessError) as exc:
            return {"executor": self.executor_name, "healthy": False, "reason": str(exc)}

    def run_task(
        self,
        brief: Dict[str, Any],
        agent_token: str | None = None,
        timeout_seconds: int = 120,
        capabilities: List[str] | None = None,
    ) -> RuntimeResult:
        if not self._binary:
            return RuntimeResult(
                executor=self.executor_name,
                status="failed",
                error_message="Claude Code CLI binary not installed.",
            )

        context_pack = self.build_context_pack(brief, capabilities)
        prompt = (
            "You are a scoped Avalia Solar Mission Control agent. "
            "Produce ONLY a valid typed JSON proposal matching the task brief. "
            "Never execute mutations or access secrets.\n\n"
            + json.dumps(context_pack, ensure_ascii=False)
        )
        cmd = [
            self._binary,
            "-p",
            "--output-format",
            "json",
            "--allowedTools",
            "Read,Grep,Glob",
            prompt,
        ]
        try:
            self._active_proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                env=self.sanitized_env(agent_token=agent_token),
            )
            stdout, stderr = self._active_proc.communicate(timeout=timeout_seconds)
            rc = self._active_proc.returncode
            self._active_proc = None
            if rc != 0:
                return RuntimeResult(
                    executor=self.executor_name,
                    status="failed",
                    logs_excerpt=(stderr or stdout)[:1000],
                    error_message=f"Claude Code exited with status {rc}",
                )
            parsed = self._extract_proposal(stdout)
            return RuntimeResult(
                executor=self.executor_name,
                status="succeeded",
                proposal=parsed,
                logs_excerpt=stdout[:1000],
            )
        except subprocess.TimeoutExpired:
            self.cancel()
            return RuntimeResult(
                executor=self.executor_name,
                status="timed_out",
                error_message=f"Claude Code timed out after {timeout_seconds}s",
            )
        except OSError as exc:
            return RuntimeResult(executor=self.executor_name, status="failed", error_message=str(exc))

    def cancel(self) -> bool:
        if self._active_proc is not None and self._active_proc.poll() is None:
            self._active_proc.terminate()
            self._active_proc = None
            return True
        return False

    @staticmethod
    def _extract_proposal(raw: str) -> Dict[str, Any] | None:
        try:
            data = json.loads(raw)
            if isinstance(data, dict) and "operation" in data:
                return data
            if isinstance(data, dict) and isinstance(data.get("result"), str):
                inner = json.loads(data["result"])
                if isinstance(inner, dict):
                    return inner
        except (ValueError, TypeError):
            return None
        return None

