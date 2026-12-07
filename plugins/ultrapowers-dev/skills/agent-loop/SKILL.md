---
name: agent-loop
description: "Use when a task requires autonomous multi-step reasoning with tool calls, where the number of steps is not known in advance."
---

# Agent Loop

An autonomous loop where the LLM repeatedly decides which tool to call, interprets results, and continues until the task is complete or a stop condition is met.

## When to Use

- The task requires **multiple tool calls** whose sequence cannot be predetermined
- Each step depends on the output of the previous step
- You need the model to decide when the task is "done"

## When NOT to Use

- The steps are fixed and known in advance (use a simple chain or DAG instead)
- The task can be solved in a single LLM call with no tools
- You need deterministic, auditable execution paths

## The Pattern

### Pseudocode (language-agnostic)

```
messages = [system_prompt, user_task]
tools = [list of tool definitions]

loop:
    response = llm.call(messages, tools)
    messages.append(response)

    if response.has_tool_calls:
        for call in response.tool_calls:
            result = execute_tool(call.name, call.arguments)
            messages.append(tool_result(call.id, result))
    else:
        break  # model produced a final text answer

    if len(messages) > CONTEXT_THRESHOLD:
        messages = summarize_and_compact(messages)

return response.text
```

### Context Window Management

The loop accumulates messages quickly. Apply these rules:

1. **Set a turn budget** -- cap iterations (e.g., 20) to prevent runaway loops.
2. **Summarize periodically** -- every N turns, ask the model to summarize progress so far, then replace old messages with the summary.
3. **Trim tool results** -- large tool outputs (file contents, API responses) should be truncated or summarized before appending.
4. **Track token usage** -- if approaching 80% of the context window, force a summarization pass.

### Concrete Example (OpenAI Python SDK)

```python
import json
from openai import OpenAI

client = OpenAI()
model = "gpt-6-luna"
run_results = {"unit": "24 passed", "integration": "7 passed, 1 failed"}
tools = [{
    "type": "function",
    "name": "get_test_result",
    "description": "Read the recorded result for one test suite.",
    "strict": True,
    "parameters": {
        "type": "object",
        "properties": {"suite": {"type": "string", "enum": list(run_results)}},
        "required": ["suite"],
        "additionalProperties": False,
    },
}]

history = [{"role": "user", "content": "Check both suites and summarize the run."}]
for _ in range(5):
    response = client.responses.create(
        model=model,
        reasoning={"effort": "low"},
        instructions="Use the recorded test results as evidence.",
        input=history,
        tools=tools,
        max_output_tokens=1024,
    )
    if response.status != "completed":
        raise RuntimeError(f"Response stopped early: {response.status}")

    calls = [item for item in response.output if item.type == "function_call"]
    if not calls:
        if not response.output_text:
            raise RuntimeError("The model returned no final answer.")
        print(response.output_text)
        break

    history.extend(response.output)
    for call in calls:
        try:
            if call.name != "get_test_result":
                raise ValueError("Unexpected tool.")
            output = {"result": run_results[json.loads(call.arguments)["suite"]]}
        except (ValueError, KeyError, TypeError):
            output = {"error": "Invalid tool or suite."}
        history.append({
            "type": "function_call_output",
            "call_id": call.call_id,
            "output": json.dumps(output),
        })
else:
    raise RuntimeError("The agent exhausted its step budget before answering.")
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| Infinite loops -- model keeps calling tools without converging | Set a hard turn budget and include "stop when done" in the system prompt |
| Context window overflow | Compact completed turns and keep each pending tool call paired with its result |
| Model forgets earlier findings | Include a running summary or scratchpad in the system prompt |
| Tool errors crash the loop | Wrap tool execution in try/catch; return error text to the model so it can adapt |
| Hallucinated tool names | Validate tool names against the registered list before execution |

## Key Insight

The agent loop's power comes from letting the model decide the next action, but its reliability comes from the guardrails you put around it -- turn budgets, context management, and error handling.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
