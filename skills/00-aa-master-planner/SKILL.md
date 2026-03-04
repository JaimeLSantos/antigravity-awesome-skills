---
name: 00-aa-master-planner
description: Orquestrar planejamento de produto e engenharia no Codex. Interpretar o objetivo do usuario, listar skills instaladas, selecionar a melhor skill por frente de trabalho e gerar PRD com matriz de roteamento de skills (triggers $skill) para a IDE executar com precisao. Usar no inicio de qualquer projeto, feature, refatoracao, descoberta tecnica ou PRD. Se faltar skill adequada, criar uma nova skill em $CODEX_HOME/skills e registrar no PRD como requisito de execucao.
---

# Master Planner

## Objetivo

Transformar uma solicitacao em PRD executavel com roteamento explicito de skills por atividade.

## Fluxo Obrigatorio

1. Entender objetivo, escopo, restricoes, prazo e criterio de sucesso.
2. Inventariar skills instaladas.
3. Quebrar o trabalho em frentes (produto, negocio, desenvolvimento, design, SEO, QA, operacao etc.).
4. Escolher skill primaria e skill de backup por frente.
5. Detectar gaps de cobertura e criar skill nova quando necessario.
6. Entregar PRD final com mapa de roteamento para a IDE.

## Comandos

Executar inventario:

```bash
python3 "$CODEX_HOME/skills/00-aa-master-planner/scripts/skill_router.py" --mode catalog --root "$CODEX_HOME/skills" --out /tmp/skills-catalog.json
```

Ranquear skills para uma frente de trabalho:

```bash
python3 "$CODEX_HOME/skills/00-aa-master-planner/scripts/skill_router.py" --mode rank --catalog /tmp/skills-catalog.json --query "<frente de trabalho>" --top 12
```

Criar skill faltante (gap):

```bash
python3 "$CODEX_HOME/skills/00-aa-master-planner/scripts/create_skill_stub.py" \
  --root "$CODEX_HOME/skills" \
  --name "<nome-da-nova-skill>" \
  --description "<descricao de quando usar e o que faz>" \
  --default-prompt "Use $<nome-da-nova-skill> para <tarefa principal>."
```

## Regras de Selecao de Skills

- Definir 1 skill primaria por frente.
- Definir 1 skill de backup quando possivel.
- Justificar em 1 frase o motivo da escolha.
- Usar trigger explicito no formato `$nome-da-skill`.
- Considerar aderencia de 0 a 5 (5 = aderencia direta ao problema).
- Se nenhuma skill atingir aderencia >= 3.0, tratar como gap e criar skill nova.

## Estrutura de Entrega (PRD)

Usar o template em `references/prd-template.md`.

Garantir que o PRD contenha:

1. Objetivo de negocio e objetivo tecnico.
2. Escopo e fora de escopo.
3. Requisitos funcionais e nao funcionais.
4. Plano por fases.
5. Matriz de roteamento de skills por atividade.
6. Tabela de gaps e skills criadas na hora.
7. Bloco final "Guia para IDE" com comandos de acionamento.

## Guia para IDE (obrigatorio no PRD)

No final do PRD, sempre incluir um bloco de roteamento como este:

```yaml
ide_skill_routing:
  - atividade: "Descoberta e escopo"
    skill_primaria: "$nome-da-skill"
    skill_backup: "$outra-skill"
  - atividade: "Implementacao backend"
    skill_primaria: "$nome-da-skill"
    skill_backup: "$outra-skill"
```

## Criterio de Qualidade

- O PRD deve permitir execucao sem ambiguidade.
- Toda atividade deve ter skill primaria definida.
- Toda lacuna deve virar skill criada ou backlog de skill com especificacao pronta.
- O resultado deve ser pronto para a IDE agir imediatamente.
