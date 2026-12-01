"""Avalia Solar Smart Shell (Fase 2 — Spec 035).

Shell interativo baseado em `prompt_toolkit` + `ui/registry.py` com:
- Autocomplete em tempo real (comandos, subgrupos, busca aproximada e opções `--flag` do contrato Click)
- Navegação de contexto (`cd <domínio>`, `..`, `/`, `env local|prod`)
- Comandos rápidos (`/search <termo>`, `/tree`, `/menu`, `help`, `clear`, `exit`)
- Barra inferior com ambiente, contexto, contagem de comandos e atalhos
- Histórico persistente em `~/.cli-anything-avalia/history`
"""

from __future__ import annotations

import os
import shlex
from typing import Iterable, List, Optional, Tuple

import click

from cli_anything.avalia.ui.components import ascli_banner, ascli_footer
from cli_anything.avalia.ui.menus import (
    render_command_tree,
    render_group_menu,
    render_welcome,
)
from cli_anything.avalia.ui.registry import (
    Node,
    build_tree,
    find,
    leaves,
    risk_of,
    search,
    short_desc,
    stats,
    suggest,
)
from cli_anything.avalia.ui.theme import get_console, glyph, plain_mode

SHELL_BUILTINS = {
    "help": "Exibir menu do contexto atual",
    "menu": "Abrir menu de navegação do contexto",
    "cd": "Entrar em um domínio (ex: cd products media)",
    "..": "Voltar um nível de contexto",
    "env": "Alternar ambiente (env local | env prod)",
    "search": "Buscar comandos no registry (ex: search nfc)",
    "tree": "Exibir árvore de comandos",
    "clear": "Limpar tela",
    "exit": "Encerrar Smart Shell",
}


class AvaliaCompleter:
    """Completer dinâmico para prompt_toolkit baseado na árvore Click viva."""

    def __init__(self, cli_root: click.Group, context_getter) -> None:
        self.cli_root = cli_root
        self.tree = build_tree(cli_root)
        self.context_getter = context_getter

    def _split_prefix(self, text: str) -> Tuple[List[str], str]:
        ends_space = text.endswith(" ")
        try:
            tokens = shlex.split(text)
        except ValueError:
            tokens = text.split()
        if ends_space:
            return tokens, ""
        if not tokens:
            return [], ""
        return tokens[:-1], tokens[-1]

    def _resolve_node(self, tokens: List[str]) -> Tuple[Node, List[str]]:
        ctx_path: Tuple[str, ...] = self.context_getter()
        # Tenta primeiro dentro do contexto atual, depois na raiz
        base = find(self.tree, ctx_path) or self.tree
        cur = base
        idx = 0
        while idx < len(tokens) and cur.is_group:
            tok = tokens[idx]
            if tok.startswith("-"):
                break
            nxt = next((c for c in cur.children if c.name == tok), None)
            if nxt is None and cur is base and ctx_path:
                # Fallback para caminho absoluto a partir da raiz
                abs_nxt = next((c for c in self.tree.children if c.name == tok), None)
                if abs_nxt is not None:
                    cur = abs_nxt
                    idx += 1
                    continue
                break
            if nxt is None:
                break
            cur = nxt
            idx += 1
        return cur, tokens[idx:]

    def complete_candidates(self, text: str) -> List[Tuple[str, str]]:
        """Retorna lista de (texto_insercao, meta_descricao) — testável sem TTY."""
        preceding, current = self._split_prefix(text)
        results: List[Tuple[str, str]] = []

        # Builtin `cd <domínio>`
        if preceding and preceding[0] == "cd":
            target_tokens = preceding[1:]
            node, _ = self._resolve_node(target_tokens)
            for child in node.children:
                if child.is_group and (not current or current.lower() in child.name.lower()):
                    results.append((child.name, f"{len(leaves(child))} cmds · {short_desc(child.command, child.path, limit=38)}"))
            return results

        # Builtin `env <local|prod>`
        if preceding and preceding[0] == "env":
            for opt in ("local", "prod"):
                if opt.startswith(current.lower()):
                    results.append((opt, "Ambiente de execução"))
            return results

        node, remaining = self._resolve_node(preceding)

        # Opções `--flag` do comando ou grupo resolvido
        if current.startswith("-") or (not node.is_group):
            used_opts = {t.split("=")[0] for t in remaining if t.startswith("-")}
            for param in node.command.params:
                if not isinstance(param, click.Option):
                    continue
                for opt in param.opts:
                    if opt in used_opts:
                        continue
                    if not current or opt.startswith(current):
                        meta = (param.help or param.type.name or "")[:52]
                        results.append((opt, meta))
            if current.startswith("-"):
                return results

        # Filhos (subgrupos e subcomandos) com busca por prefixo + substring
        if node.is_group:
            low = current.lower()
            scored: List[Tuple[int, str, str]] = []
            for child in node.children:
                cname = child.name.lower()
                if not low or cname.startswith(low):
                    rank = 0
                elif low in cname:
                    rank = 1
                else:
                    continue
                if child.is_group:
                    meta = f"grupo ({len(leaves(child))}) · {short_desc(child.command, child.path, limit=42)}"
                else:
                    meta = f"[{risk_of(child.command)}] {short_desc(child.command, child.path, limit=44)}"
                scored.append((rank, child.name, meta))
            # Inclui builtins apenas na raiz do prompt (sem tokens anteriores)
            if not preceding:
                for bname, bdesc in SHELL_BUILTINS.items():
                    if not low or bname.startswith(low):
                        scored.append((2, bname, f"shell · {bdesc}"))
            scored.sort(key=lambda item: (item[0], item[1]))
            results.extend((name, meta) for _, name, meta in scored[:30])

        return results

    def get_completions(self, document, complete_event) -> Iterable:
        from prompt_toolkit.completion import Completion

        text = document.text_before_cursor
        _, current = self._split_prefix(text)
        for candidate, meta in self.complete_candidates(text):
            yield Completion(
                candidate,
                start_position=-len(current),
                display=candidate,
                display_meta=meta,
            )


def run_smart_shell(cli_root: click.Group, version: str, initial_env: str = "local") -> None:
    """Inicia o Avalia Solar Smart Shell interativo com autocomplete ao vivo."""
    env = initial_env
    context_path: Tuple[str, ...] = ()
    tree = build_tree(cli_root)
    st = stats(tree)
    console = get_console()
    # Import only when opening the shell; repl_skin imports ui.components.
    from cli_anything.avalia.utils.repl_skin import ReplSkin

    skin = ReplSkin("avalia", version=version)

    console.print(ascli_banner(version=version, env=env, subtitle="Smart Shell · Autocomplete ao vivo"))
    console.print(
        ascli_footer(
            [
                ("Tab", "autocompletar"),
                ("cd <domínio>", "fixar contexto"),
                ("search <termo>", "buscar"),
                ("env prod|local", "trocar ambiente"),
                ("exit", "sair"),
            ]
        )
    )
    console.print()

    completer_adapter = AvaliaCompleter(cli_root, lambda: context_path)
    pt_session = None
    try:
        from prompt_toolkit import PromptSession
        from prompt_toolkit.auto_suggest import AutoSuggestFromHistory
        from prompt_toolkit.completion import Completer
        from prompt_toolkit.history import FileHistory

        class _PTCompleter(Completer):
            def get_completions(self, document, complete_event):
                yield from completer_adapter.get_completions(document, complete_event)

        def _toolbar():
            from prompt_toolkit.formatted_text import FormattedText

            ctx_label = " / ".join(context_path) if context_path else "root"
            return FormattedText(
                [
                    ("class:bottom-toolbar.text", f" env: {env.upper()}  │  context: {ctx_label}  │  {st.commands} cmds  │  Tab: completar · Ctrl+R: histórico · exit: sair "),
                ]
            )

        pt_session = PromptSession(
            history=FileHistory(skin.history_file),
            auto_suggest=AutoSuggestFromHistory(),
            completer=_PTCompleter(),
            complete_while_typing=True,
            style=skin.get_prompt_style(),
            bottom_toolbar=_toolbar,
            enable_history_search=True,
        )
    except Exception:  # noqa: BLE001
        pt_session = None

    while True:
        ctx_label = f"{env}:{'/'.join(context_path)}" if context_path else env
        try:
            line = skin.get_input(pt_session, project_name=ctx_label)
        except (EOFError, KeyboardInterrupt):
            skin.print_goodbye()
            break

        if not line:
            continue

        try:
            args = shlex.split(line)
        except ValueError as exc:
            skin.error(f"Erro de sintaxe: {exc}")
            continue

        head = args[0].lower()

        if head in ("exit", "quit", "q"):
            skin.print_goodbye()
            break

        if head == "clear":
            os.system("clear" if os.name != "nt" else "cls")
            continue

        if head in ("help", "?", "menu"):
            if context_path:
                render_group_menu(cli_root, context_path, env=env)
            else:
                render_welcome(cli_root, version=version, env=env)
            continue

        if head == "..":
            context_path = context_path[:-1]
            continue

        if head == "cd":
            if len(args) == 1 or args[1] in ("/", "~", "root"):
                context_path = ()
                continue
            target = context_path + tuple(args[1:])
            node = find(tree, target) or find(tree, tuple(args[1:]))
            if node and node.is_group:
                context_path = node.path
                render_group_menu(cli_root, context_path, env=env)
            else:
                skin.error(f"Domínio não encontrado: {' '.join(args[1:])}")
            continue

        if head == "env":
            if len(args) >= 2 and args[1].lower() in ("local", "prod"):
                env = args[1].lower()
                skin.success(f"Ambiente alterado para {env.upper()}.")
            else:
                skin.info(f"Ambiente atual: {env.upper()}. Use: env local | env prod")
            continue

        if head == "tree":
            dom = " ".join(args[1:]) if len(args) > 1 else (" ".join(context_path) if context_path else None)
            render_command_tree(cli_root, domain=dom)
            continue

        if head == "search" and len(args) >= 2:
            term = " ".join(args[1:])
            hits = search(tree, term, limit=20)
            if not hits:
                skin.warning(f"Nenhum comando encontrado para '{term}'.")
            else:
                rows = [[h.display, risk_of(h.command), short_desc(h.command, h.path, limit=56)] for h in hits]
                skin.table(["COMANDO", "RISCO", "DESCRIÇÃO"], rows, max_col_width=56)
            continue

        # Execução do comando Click (respeitando contexto atual se aplicável)
        exec_args = args
        if context_path:
            cur_node = find(tree, context_path)
            if cur_node and any(c.name == args[0] for c in cur_node.children):
                exec_args = list(context_path) + args

        full_argv = ["--env", env] + (["--no-color"] if plain_mode() else []) + exec_args
        try:
            cli_root.main(args=full_argv, standalone_mode=False)
        except SystemExit:
            pass
        except click.NoSuchOption as exc:
            skin.error(exc.format_message())
        except click.UsageError as exc:
            skin.error(exc.format_message())
            tips = suggest(tree, context_path, args[0])
            if tips:
                skin.hint(f"Você quis dizer: {', '.join(tips)}?")
        except click.ClickException as exc:
            skin.error(exc.format_message())
        except Exception as exc:  # noqa: BLE001
            skin.error(str(exc))
