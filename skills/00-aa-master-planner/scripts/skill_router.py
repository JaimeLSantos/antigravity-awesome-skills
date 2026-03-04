#!/usr/bin/env python3
import argparse
import json
import os
import re
from pathlib import Path


def normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def tokens(text: str):
    return [t for t in normalize(text).split() if t]


def parse_frontmatter(markdown: str):
    match = re.match(r"^---\n(.*?)\n---", markdown, re.DOTALL)
    if not match:
        return {}
    data = {}
    for line in match.group(1).splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        data[key.strip()] = value.strip().strip('"\'')
    return data


def discover_skills(root: Path):
    skills = []
    for entry in sorted(root.iterdir()):
        if not entry.is_dir():
            continue
        if entry.name.startswith(".") or entry.name == ".system":
            continue

        skill_md = entry / "SKILL.md"
        if not skill_md.exists():
            continue

        try:
            content = skill_md.read_text(encoding="utf-8")
        except OSError:
            continue

        fm = parse_frontmatter(content)
        skill_name = fm.get("name", entry.name)
        description = fm.get("description", "Sem descricao informada")
        skills.append(
            {
                "id": entry.name,
                "name": skill_name,
                "description": description,
                "trigger": f"${entry.name}",
                "path": str(entry),
            }
        )
    return skills


def score_skill(query: str, skill: dict):
    q_tokens = tokens(query)
    if not q_tokens:
        return 0.0

    skill_text = f"{skill['name']} {skill['description']}"
    skill_tokens = set(tokens(skill_text))
    name_tokens = set(tokens(skill["name"]))

    overlap = sum(1 for t in q_tokens if t in skill_tokens)
    name_overlap = sum(1 for t in q_tokens if t in name_tokens)

    overlap_ratio = overlap / len(q_tokens)
    name_ratio = name_overlap / len(q_tokens)

    phrase_bonus = 0.0
    if normalize(query) in normalize(skill_text):
        phrase_bonus = 0.7

    score = overlap_ratio * 3.4 + name_ratio * 1.2 + phrase_bonus
    return round(min(5.0, score), 2)


def run_catalog(args):
    root = Path(os.path.expanduser(args.root)).resolve()
    skills = discover_skills(root)

    payload = {
        "root": str(root),
        "total": len(skills),
        "skills": skills,
    }

    if args.out:
        out_path = Path(args.out).resolve()
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps(payload, ensure_ascii=False, indent=2))


def run_rank(args):
    if args.catalog:
        data = json.loads(Path(args.catalog).read_text(encoding="utf-8"))
        skills = data.get("skills", [])
    else:
        root = Path(os.path.expanduser(args.root)).resolve()
        skills = discover_skills(root)

    ranked = []
    for skill in skills:
        s = score_skill(args.query, skill)
        if s <= 0:
            continue
        ranked.append({**skill, "fit_score": s})

    ranked.sort(key=lambda x: x["fit_score"], reverse=True)
    payload = {
        "query": args.query,
        "total_candidates": len(ranked),
        "top": ranked[: args.top],
    }
    print(json.dumps(payload, ensure_ascii=False, indent=2))


def main():
    parser = argparse.ArgumentParser(description="Cataloga e ranqueia skills para planejamento.")
    parser.add_argument("--mode", choices=["catalog", "rank"], required=True)
    parser.add_argument(
        "--root",
        default=os.path.join(os.environ.get("CODEX_HOME", os.path.expanduser("~/.codex")), "skills"),
        help="Diretorio raiz de skills",
    )
    parser.add_argument("--out", help="Arquivo de saida para catalogo JSON")
    parser.add_argument("--catalog", help="Arquivo de catalogo JSON previamente gerado")
    parser.add_argument("--query", help="Consulta para ranqueamento")
    parser.add_argument("--top", type=int, default=10, help="Quantidade maxima de skills no ranking")
    args = parser.parse_args()

    if args.mode == "catalog":
        run_catalog(args)
        return

    if not args.query:
        raise SystemExit("--query e obrigatorio quando --mode rank")
    run_rank(args)


if __name__ == "__main__":
    main()
