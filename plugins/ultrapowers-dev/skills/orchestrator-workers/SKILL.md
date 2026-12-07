---
name: orchestrator-workers
description: "Use when a complex task can be decomposed into subtasks that benefit from specialized prompts or models."
---

# Orchestrator-Workers

A central orchestrator analyzes the task, breaks it into subtasks, delegates each to a specialized worker, then synthesizes the results into a coherent output.

## When to Use

- The task naturally decomposes into **distinct subtasks** (e.g., "review this PR" = check logic + check style + check tests)
- Different subtasks benefit from **different system prompts, tools, or models**
- You need the decomposition to be **dynamic** -- the orchestrator decides the subtasks at runtime

## When NOT to Use

- The subtasks are fixed and known in advance (use a DAG workflow instead)
- A single prompt can handle the full task well enough
- Subtasks are tightly coupled and require shared mutable state

## The Pattern

### Pseudocode (language-agnostic)

```
function orchestrate(task):
    plan = orchestrator_llm.call(
        "Break this task into subtasks. Return JSON list.",
        task
    )

    results = {}
    for subtask in plan.subtasks:
        worker = select_worker(subtask.type)
        results[subtask.id] = worker.execute(subtask.instructions)

    synthesis = orchestrator_llm.call(
        "Synthesize these results into a final answer.",
        results
    )
    return synthesis
```

### Worker Selection Criteria

Choose workers based on these factors:

| Factor | Example |
|---|---|
| **Domain expertise** | Security review vs. performance review |
| **Tool access** | Worker with database access vs. worker with file system access |
| **Model tier** | Use a cheaper/faster model for simple extraction; a stronger model for reasoning |
| **Prompt specialization** | Each worker gets a focused system prompt with domain-specific instructions |

### Synthesis Quality

The synthesis step is where most orchestrator failures happen. Improve it by:

1. **Structured worker outputs** -- require workers to return results in a consistent format (JSON with `findings`, `confidence`, `evidence` fields).
2. **Conflict resolution** -- instruct the orchestrator to flag contradictions between workers.
3. **Weighted aggregation** -- let workers report confidence scores; the orchestrator weighs accordingly.

### Concrete Example (OpenAI Python SDK)

```python
import json
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

class Subtask(BaseModel):
    role: Literal["logic", "readability", "tests"]
    focus: str

class ReviewPlan(BaseModel):
    subtasks: list[Subtask]

diff = "- total = subtotal\n+ total = subtotal + tax"
roles = {
    "logic": "Review business logic and edge cases.",
    "readability": "Review naming and readability.",
    "tests": "Identify missing tests.",
}

MODEL = "gpt-6-luna"

with OpenAI() as client:
    plan_response = client.responses.parse(
        model=MODEL,
        instructions="Plan a review with one to three distinct subtasks.",
        input=diff, text_format=ReviewPlan,
    )
    plan = plan_response.output_parsed
    if plan_response.status != "completed" or plan is None or not 1 <= len(plan.subtasks) <= 3:
        raise RuntimeError("The orchestrator did not return a usable review plan.")

    results = []
    for task in plan.subtasks:
        review = client.responses.create(
            model=MODEL, reasoning={"effort": "none"}, instructions=roles[task.role],
            input=f"Focus: {task.focus}\nDiff:\n{diff}",
        )
        results.append({
            "role": task.role,
            "review": review.output_text if review.status == "completed" else "",
        })

    final = client.responses.create(
        model=MODEL,
        instructions="Combine the findings and call out any missing review results.",
        input=json.dumps(results),
    )
    if final.status != "completed" or not final.output_text:
        raise RuntimeError("The orchestrator did not return a final review.")
    print(final.output_text)
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| Orchestrator creates too many subtasks | Limit subtask count (3-7); instruct it to merge related work |
| Workers produce inconsistent output formats | Enforce a structured output schema for all workers |
| Synthesis drops important findings | Require the orchestrator to reference each worker's output explicitly |
| Single worker failure kills the pipeline | Catch errors per-worker; pass partial results to synthesis with notes on what failed |
| Overhead exceeds benefit for simple tasks | Add a pre-check: if the task is simple, skip orchestration and answer directly |

## Key Insight

The orchestrator pattern trades latency and cost for quality -- it only pays off when the task genuinely benefits from specialized perspectives that a single prompt cannot provide.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
