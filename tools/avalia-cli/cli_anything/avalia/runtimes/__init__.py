"""Agent runtime adapters for Claude Code, Antigravity, and Internal executors."""
from cli_anything.avalia.runtimes.antigravity import AntigravityRuntime
from cli_anything.avalia.runtimes.base import BaseRuntimeAdapter, RuntimeResult
from cli_anything.avalia.runtimes.claude_code import ClaudeCodeRuntime
from cli_anything.avalia.runtimes.internal import InternalRuntime

RUNTIMES = {
    "claude-code": ClaudeCodeRuntime,
    "antigravity": AntigravityRuntime,
    "internal": InternalRuntime,
}


def get_runtime(executor: str) -> BaseRuntimeAdapter:
    cls = RUNTIMES.get(executor)
    if cls is None:
        raise ValueError(f"Unsupported runtime executor: {executor}")
    return cls()


__all__ = [
    "AntigravityRuntime",
    "BaseRuntimeAdapter",
    "ClaudeCodeRuntime",
    "InternalRuntime",
    "RUNTIMES",
    "RuntimeResult",
    "get_runtime",
]

