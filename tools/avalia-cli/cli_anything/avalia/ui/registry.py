"""Command Registry de apresentação — fonte única para menus, ajuda, shell e completion.

Tudo aqui é derivado da árvore Click registrada (`avalia_cli.cli`). Os únicos dados
curados manualmente são rótulos curtos em PT-BR e a organização em seções da Welcome
Screen; grupos novos que não estiverem mapeados aparecem automaticamente em "OUTROS".
"""

from __future__ import annotations

import difflib
import json
import os
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

import click

RISK_ORDER = ("R3", "R2", "R1", "R0")
_TAG_RE = re.compile(r"\s*\[(?:R[0-3])(?:/R[0-3])*\]\s*")

# Rótulos curtos (≤ 34 chars) para a Welcome Screen e menus de topo.
GROUP_LABELS: Dict[str, str] = {
    "mission": "Mission Control e Kanban de filas",
    "founder": "Ritual diário e visão executiva",
    "system": "Saúde do sistema e contadores",
    "company": "Gerenciar empresas",
    "category": "Categorias e taxonomia",
    "brands": "Fabricantes e marcas",
    "services": "Catálogo de serviços",
    "storefront": "Brand Pages e vitrines",
    "products": "Catálogo, PIM e mídia",
    "catalog": "Catálogo mestre e ofertas",
    "admin": "Paridade ActiveAdmin",
    "crm": "Gestão comercial e omnichannel",
    "leads": "Oportunidades e roteamento",
    "proposals": "Propostas do marketplace",
    "projects": "Projetos e marcos de entrega",
    "billing": "Assinaturas e faturamento",
    "revenue": "Inteligência de receita",
    "financing": "Financiamento solar",
    "ads": "Banners e inventário de mídia",
    "growth": "Inteligência de crescimento",
    "demand": "Ativação de demanda",
    "intent": "Buyer Intent Engine",
    "market": "Mercado e tendências",
    "reviews": "Avaliações e coleta QR/NFC",
    "reputation": "Moderação e reputação",
    "trust": "Trust Score explicável",
    "ranking": "Ranking orgânico",
    "badge": "Selos e conquistas",
    "curation": "Curadoria e qualidade de dados",
    "moderation": "Trust & Safety e fórum",
    "seo": "Search Engine Optimization",
    "aeo": "AI Engine Optimization",
    "gsc": "Google Search Console",
    "research": "Pesquisa web e concorrência",
    "search": "Busca web e zero-results",
    "crawl": "Crawler SSRF-safe",
    "competitors": "Concorrentes",
    "news": "Radar Solar (RSS)",
    "knowledge": "Base de conhecimento PT-BR",
    "content": "Conteúdo editorial e FAQs",
    "articles": "Artigos do blog",
    "trends": "Tendências de busca",
    "analytics": "Telemetria e atribuição",
    "ai": "Assistente de inbox IA",
    "users": "Usuários e identidade",
    "privacy": "LGPD e consentimentos",
    "notifications": "Central de notificações",
    "messaging": "Mensageria P2P e SLA",
    "chat": "Chat IA e handoff humano",
    "reviewer": "Ecossistema de reviewers",
    "social": "Distribuição social",
    "groups": "Comunidades",
    "ops": "Infraestrutura e observabilidade",
    "geo": "Camada geográfica, IBGE e mapas",
    "waha": "WhatsApp Gateway",
    "workflow": "Workflows de IA",
    "cron": "Crons e timers",
    "jobs": "Filas Sidekiq/Redis",
    "mcp": "Governança MCP",
    "tools": "Registry e cobertura",
    "auth": "Identidade do operador",
    "context": "Ambiente e multi-tenant",
    "policy": "Políticas de risco R0–R3",
    "plan": "Simulação Plan/Apply",
    "audit": "Trilha de auditoria",
    "shell": "Smart Shell com autocomplete",
    "repl": "Alias do Smart Shell",
    "menu": "Menu de navegação",
    "tree": "Árvore de comandos",
    "completion": "Autocomplete Bash/Zsh/Fish",
}

WELCOME_SECTIONS: List[Tuple[str, List[str]]] = [
    ("EXECUTIVO", ["founder", "system"]),
    ("MARKETPLACE", ["company", "category", "brands", "services", "storefront", "products", "catalog", "admin"]),
    ("NEGÓCIOS", ["crm", "leads", "proposals", "projects", "billing", "revenue", "financing", "ads"]),
    ("GROWTH & DEMANDA", ["growth", "demand", "intent", "market", "analytics"]),
    ("CONFIANÇA & REPUTAÇÃO", ["reviews", "reputation", "trust", "ranking", "badge", "curation", "moderation"]),
    ("INTELIGÊNCIA", ["seo", "aeo", "gsc", "research", "news", "knowledge", "content", "ai"]),
    ("COMUNIDADE & IDENTIDADE", ["users", "privacy", "notifications", "messaging", "chat", "reviewer", "social", "groups"]),
    ("OPERAÇÕES", ["mission", "ops", "geo", "waha", "workflow", "cron", "jobs", "mcp"]),
    ("GOVERNANÇA", ["tools", "auth", "context", "policy", "plan", "audit"]),
    ("INTERATIVO", ["shell", "menu", "tree", "completion"]),
]

# Grupos que só re-expõem comandos de outro grupo (exibidos como alias, não como domínio).
HIDDEN_FROM_WELCOME = {"repl"}

# Seções curadas dentro de grupos grandes; comandos não listados caem nas seções por risco.
SECTION_HINTS: Dict[str, List[Tuple[str, List[str]]]] = {
    "products media": [
        ("DESCOBERTA", ["list", "get", "missing", "duplicates", "broken", "low-resolution", "sources", "match"]),
        ("PROCESSAMENTO", ["optimize", "convert", "compress", "resize", "crop", "background", "hash"]),
        ("GESTÃO", ["upload", "bulk-upload", "import-url", "import-csv", "replace", "reorder", "primary", "remove", "download"]),
        ("QUALIDADE", ["validate", "doctor", "metadata", "licenses", "alt-text"]),
    ],
    "products": [
        ("CATÁLOGO", ["list", "get", "create", "update", "archive", "bulk", "import", "export"]),
        ("INTELIGÊNCIA DE PRODUTO", ["overview-360", "offers", "pricing", "distributors", "lifecycle", "quality"]),
        ("FICHA TÉCNICA", ["specifications", "spec-templates", "documents"]),
    ],
    "growth": [
        ("EXECUTIVO", ["north-star", "daily-briefing", "weekly-review", "health"]),
        ("DIAGNÓSTICO", ["funnel", "bottlenecks", "opportunities", "alerts"]),
    ],
}


@dataclass
class Node:
    """Nó do registry (grupo ou comando) com caminho completo."""

    path: Tuple[str, ...]
    command: click.Command
    is_group: bool
    children: List["Node"] = field(default_factory=list)

    @property
    def name(self) -> str:
        return self.path[-1] if self.path else "avalia"

    @property
    def dotted(self) -> str:
        return ".".join(self.path)

    @property
    def display(self) -> str:
        return " ".join(("avalia",) + self.path)


def strip_tags(text: str) -> str:
    return _TAG_RE.sub(" ", text or "").strip()


def risk_of(cmd: click.Command) -> str:
    doc = " ".join((cmd.help or "").split())
    for tag in RISK_ORDER:
        # Mesma regra do Tool Registry (governance._collect_all_tools): maior risco declarado vence
        if f"[{tag}]" in doc or f"/{tag}]" in doc:
            return tag
    return "R0"


def full_desc(cmd: click.Command) -> str:
    raw = cmd.help or cmd.short_help or ""
    # Remove bloco "\b" do Click e normaliza espaços por parágrafo
    paragraphs = [" ".join(p.split()) for p in raw.replace("\b", "").split("\n\n")]
    return strip_tags("\n\n".join(p for p in paragraphs if p))


def short_desc(cmd: click.Command, path: Tuple[str, ...] = (), limit: int = 0) -> str:
    if len(path) == 1 and path[0] in GROUP_LABELS and isinstance(cmd, click.Group):
        text = GROUP_LABELS[path[0]]
    else:
        text = full_desc(cmd).split("\n\n")[0]
        # Primeira frase, sem parênteses longos de detalhe técnico
        text = re.split(r"(?<=[.!?])\s", text, maxsplit=1)[0].rstrip(".")
    if limit and len(text) > limit:
        text = text[: limit - 1].rstrip() + "…"
    return text


def build_tree(root: click.Group) -> Node:
    def walk(cmd: click.Command, path: Tuple[str, ...]) -> Node:
        is_group = isinstance(cmd, click.Group)
        node = Node(path=path, command=cmd, is_group=is_group)
        if is_group:
            for name in sorted(cmd.commands):
                sub = cmd.commands[name]
                if getattr(sub, "hidden", False):
                    continue
                node.children.append(walk(sub, path + (name,)))
        return node

    return walk(root, ())


def find(root: Node, path: Iterable[str]) -> Optional[Node]:
    node = root
    for part in path:
        nxt = next((c for c in node.children if c.name == part), None)
        if nxt is None:
            return None
        node = nxt
    return node


def leaves(node: Node) -> List[Node]:
    if not node.is_group:
        return [node]
    out: List[Node] = []
    for child in node.children:
        out.extend(leaves(child))
    return out


def risk_histogram(node: Node) -> Dict[str, int]:
    hist = {"R0": 0, "R1": 0, "R2": 0, "R3": 0}
    for leaf in leaves(node):
        hist[risk_of(leaf.command)] += 1
    return hist


@dataclass
class Stats:
    commands: int
    unique: int
    groups: int
    subgroups: int
    risk: Dict[str, int]


def stats(root: Node) -> Stats:
    all_leaves = leaves(root)
    unique = {id(getattr(n.command, "callback", None) or n.command) for n in all_leaves}
    top_groups = [c for c in root.children if c.is_group]

    def count_groups(n: Node) -> int:
        return sum(1 + count_groups(c) for c in n.children if c.is_group)

    return Stats(
        commands=len(all_leaves),
        unique=len(unique),
        groups=len(top_groups),
        subgroups=count_groups(root),
        risk=risk_histogram(root),
    )


def alias_targets(root: Node) -> Dict[str, str]:
    """Detecta grupos de topo cujos comandos são subconjunto de outro grupo maior."""
    sets: Dict[str, set] = {}
    for child in root.children:
        if child.is_group:
            sets[child.name] = {id(n.command) for n in leaves(child)}
    aliases: Dict[str, str] = {}
    for name, cmds in sets.items():
        if not cmds:
            continue
        best = None
        for other, ocmds in sets.items():
            if other == name or len(ocmds) <= len(cmds):
                continue
            if cmds <= ocmds and (best is None or len(ocmds) < len(sets[best])):
                best = other
        if best:
            aliases[name] = best
    return aliases


def welcome_sections(root: Node) -> List[Tuple[str, List[Node]]]:
    by_name = {c.name: c for c in root.children}
    aliases = alias_targets(root)
    used = set(HIDDEN_FROM_WELCOME) | set(aliases)
    sections: List[Tuple[str, List[Node]]] = []
    for title, names in WELCOME_SECTIONS:
        nodes = [by_name[n] for n in names if n in by_name and n not in used]
        used.update(n.name for n in nodes)
        if nodes:
            sections.append((title, nodes))
    leftover = [c for c in root.children if c.name not in used]
    if leftover:
        sections.append(("OUTROS", leftover))
    return sections


def group_sections(node: Node) -> List[Tuple[str, List[Node]]]:
    """Organiza filhos de um grupo: subgrupos, seções curadas e, por fim, seções por risco."""
    key = " ".join(node.path)
    sections: List[Tuple[str, List[Node]]] = []
    subgroups = [c for c in node.children if c.is_group]
    leafs = [c for c in node.children if not c.is_group]
    placed: set = set()
    for title, names in SECTION_HINTS.get(key, []):
        items = [c for c in leafs if c.name in names]
        items.sort(key=lambda c: names.index(c.name))
        if items:
            sections.append((title, items))
            placed.update(c.name for c in items)
    rest = [c for c in leafs if c.name not in placed]
    buckets = [
        ("CONSULTA", ("R0", "R1")),
        ("ESCRITA AUDITADA · PLAN/APPLY", ("R2",)),
        ("OPERAÇÕES CRÍTICAS", ("R3",)),
    ]
    for title, tiers in buckets:
        items = [c for c in rest if risk_of(c.command) in tiers]
        if items:
            label = title if not placed else ("OUTROS · " + title)
            sections.append((label, items))
    if subgroups:
        sections.append(("SUBGRUPOS", subgroups))
    return sections


def siblings(root: Node, node: Node, limit: int = 4) -> List[Node]:
    parent = find(root, node.path[:-1])
    if not parent:
        return []
    others = [c for c in parent.children if c is not node and not c.is_group]
    stem = node.name.split("-")[0]
    others.sort(key=lambda c: (0 if c.name.split("-")[0] == stem else 1, c.name))
    return others[:limit]


def suggest(root: Node, path: Tuple[str, ...], token: str, limit: int = 3) -> List[str]:
    parent = find(root, path) or root
    names = [c.name for c in parent.children]
    hits = difflib.get_close_matches(token, names, n=limit, cutoff=0.5)
    if not hits:
        hits = [n for n in names if token and token in n][:limit]
    return hits


def search(root: Node, term: str, limit: int = 25) -> List[Node]:
    q = term.lower().strip()
    scored: List[Tuple[int, Node]] = []
    for leaf in leaves(root):
        name = " ".join(leaf.path).lower()
        desc = full_desc(leaf.command).lower()
        if q in leaf.name.lower():
            scored.append((0, leaf))
        elif q in name:
            scored.append((1, leaf))
        elif q in desc:
            scored.append((2, leaf))
    scored.sort(key=lambda t: (t[0], len(t[1].path), t[1].display))
    return [n for _, n in scored[:limit]]


# ── Cache de cobertura (Welcome Screen não toca o banco) ────────────────────

def cache_path() -> Path:
    base = os.environ.get("XDG_CACHE_HOME") or str(Path.home() / ".cache")
    return Path(base) / "avalia-cli" / "coverage.json"


def save_coverage_cache(data: Dict) -> None:
    try:
        path = cache_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "database_tables": data.get("database_tables"),
            "total_cli_commands": data.get("total_cli_commands"),
            "cli_version": data.get("cli_version"),
            "saved_at": int(time.time()),
        }
        path.write_text(json.dumps(payload), encoding="utf-8")
    except OSError:
        pass


def load_coverage_cache() -> Dict:
    try:
        return json.loads(cache_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
