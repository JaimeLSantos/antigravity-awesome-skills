#!/usr/bin/env python3
import argparse
import os
import re
from pathlib import Path


def normalize_name(name: str) -> str:
    value = re.sub(r"[^a-z0-9-]+", "-", name.lower())
    value = re.sub(r"-+", "-", value).strip("-")
    if not value:
        raise ValueError("Nome da skill invalido")
    return value[:63]


def titleize(name: str) -> str:
    return " ".join(part.capitalize() for part in name.split("-"))


def write_file(path: Path, content: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="Cria um stub de skill para cobrir gaps de planejamento.")
    parser.add_argument("--root", required=True, help="Diretorio raiz de skills")
    parser.add_argument("--name", required=True, help="Nome da skill (sera normalizado)")
    parser.add_argument("--description", required=True, help="Descricao da skill com gatilhos de uso")
    parser.add_argument(
        "--default-prompt",
        default="",
        help="Prompt padrao para agents/openai.yaml",
    )
    args = parser.parse_args()

    root = Path(os.path.expanduser(args.root)).resolve()
    skill_name = normalize_name(args.name)
    skill_dir = root / skill_name

    if skill_dir.exists():
        raise SystemExit(f"Skill ja existe: {skill_dir}")

    display_name = titleize(skill_name)
    default_prompt = args.default_prompt.strip() or f"Use ${skill_name} para executar a tarefa especializada desta skill."

    skill_md = f"""---
name: {skill_name}
description: {args.description.strip()}
---

# {display_name}

## Objetivo

Entregar a especialidade desta skill de forma repetivel e com qualidade.

## Fluxo Basico

1. Interpretar o pedido do usuario.
2. Planejar etapas da tarefa.
3. Executar e validar resultado.
4. Reportar saidas, riscos e proximos passos.
"""

    openai_yaml = f"""interface:
  display_name: \"{display_name}\"
  short_description: \"Skill criada para fechar gap de planejamento\"
  default_prompt: \"{default_prompt}\"
"""

    write_file(skill_dir / "SKILL.md", skill_md)
    write_file(skill_dir / "agents" / "openai.yaml", openai_yaml)

    print(f"[OK] Skill criada: {skill_dir}")
    print(f"[OK] Acionamento: ${skill_name}")


if __name__ == "__main__":
    main()
