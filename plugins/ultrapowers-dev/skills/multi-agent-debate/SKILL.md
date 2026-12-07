---
name: multi-agent-debate
description: "Use when a decision benefits from adversarial perspectives, where a single LLM call might be biased or miss edge cases."
---

# Multi-Agent Debate

Multiple LLM agents with distinct personas argue a question across multiple rounds. A judge agent evaluates the arguments and either declares convergence or triggers another round. This surfaces blind spots that a single perspective misses.

## When to Use

- **High-stakes decisions** where a wrong answer is costly (architecture choices, legal analysis, safety reviews)
- The question has **genuinely different valid perspectives** (trade-offs, not factual lookups)
- You suspect a single LLM call would exhibit **sycophancy or confirmation bias**

## When NOT to Use

- The question has a **clear factual answer** -- debate adds latency and cost for no gain
- You need **speed** -- debate requires 3+ sequential rounds minimum
- The personas are artificial and do not represent real disagreements (debate theater)

### Decision Tree

```
Is the answer objectively verifiable? --> YES --> Skip debate, use tool/retrieval
                                     --> NO  --> Are there genuine trade-offs?
                                                 --> YES --> Use debate
                                                 --> NO  --> Single call is fine
```

## The Pattern

### Pseudocode (language-agnostic)

```
agents = [
    {persona: "Advocate for approach A", system_prompt: "..."},
    {persona: "Advocate for approach B", system_prompt: "..."},
]
judge = {system_prompt: "Evaluate arguments. Declare winner or request another round."}

history = []
question = user_input

for round in range(MAX_ROUNDS):
    for agent in agents:
        argument = agent.call(question, history)
        history.append({agent: agent.persona, argument: argument})

    verdict = judge.call(history)

    if verdict.converged:
        return verdict.final_answer

    question = verdict.follow_up  # refine the question for next round

return judge.call(history, force_decision=True)
```

### Convergence Detection

Stop the debate when:

1. **Agreement** -- both agents reach the same conclusion (check with the judge)
2. **Diminishing returns** -- new arguments repeat earlier points (judge detects no novel content)
3. **Round budget exhausted** -- force a decision after MAX_ROUNDS (typically 3-5)
4. **Confidence threshold** -- the judge assigns a confidence score; stop when it exceeds a threshold

### Concrete Example (OpenAI Python SDK)

```python
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

MODEL = "gpt-6-luna"

class Verdict(BaseModel):
    converged: bool
    winner: Literal["A", "B"] | None
    reason: str
    follow_up: str | None

question = "Should we split our Django app into services?"
perspectives = {
    "A": "Make the case for microservices, including their costs.",
    "B": "Make the case for a modular monolith, including its limitations.",
}
history = ""

with OpenAI() as client:
    for round_number in range(1, 5):
        arguments = []
        context = f"Question: {question}\nPrevious rounds:\n{history}"
        for name, instructions in perspectives.items():
            reply = client.responses.create(
                model=MODEL, reasoning={"effort": "none"},
                instructions=instructions, input=context,
            )
            if reply.status != "completed" or not reply.output_text:
                raise RuntimeError(f"Perspective {name} did not return an argument.")
            arguments.append(f"{name}: {reply.output_text}")

        history += f"\nRound {round_number}\n" + "\n".join(arguments)
        judgment = client.responses.parse(
            model=MODEL,
            instructions="Judge the arguments against the question. Identify unresolved tradeoffs.",
            input=f"Question: {question}\n{history}",
            text_format=Verdict,
        )
        verdict = judgment.output_parsed
        if judgment.status != "completed" or verdict is None:
            raise RuntimeError("The judge did not return a verdict.")
        if verdict.converged or not verdict.follow_up:
            break
        question = verdict.follow_up

    print(f"Verdict after {round_number} round(s): {verdict.reason}")
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| Agents converge too quickly (agreeing to agree) | Give each agent a strong persona; instruct them to steelman their position |
| Debate never converges | Set a hard round limit (3-5); have the judge force a decision |
| Judge is biased toward one side | Use a neutral judge prompt; rotate judge persona or use a different model |
| Token cost explodes with full history | Summarize history between rounds; only pass the latest arguments plus a summary |
| Debate on factual questions wastes tokens | Pre-screen: if the question is verifiable, skip debate entirely |

## Key Insight

Debate is most valuable when the cost of a wrong decision exceeds the cost of 3-5 extra LLM calls -- use it for architecture, strategy, and safety, not for routine tasks.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
