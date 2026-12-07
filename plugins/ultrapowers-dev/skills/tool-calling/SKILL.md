---
name: tool-calling
description: "Use when an LLM needs to interact with external systems, APIs, or data sources through structured function calls."
---

# Tool Calling

The LLM receives a list of available tools with JSON schemas describing their inputs. When the model determines it needs external data or actions, it emits a structured tool call instead of plain text. Your code executes the tool and returns the result for the model to interpret.

## When to Use

- The model needs **real-time or external data** it cannot know from training (database queries, API calls, file reads)
- The task requires **actions with side effects** (sending emails, creating records, deploying code)
- You want **structured, validated inputs** rather than parsing free-text model output

## When NOT to Use

- The model can answer from its training knowledge alone
- You need the model to produce free-form output, not call functions
- The tools are so numerous (100+) that the model cannot reliably select among them

## The Pattern

### Pseudocode (language-agnostic)

```
tools_by_name = {
    "get_weather": {
        description: "Get current weather for a city",
        argument_schema: {
            type: "object",
            properties: {city: {type: "string", description: "City name"}},
            required: ["city"]
        }
    }
}

response = llm.call(messages, tools_by_name)

if response.has_tool_calls:
    messages.append(response)
    results = []
    for call in response.tool_calls:
        tool = tools_by_name[call.name]
        validated_input = validate(call.arguments, tool.argument_schema)
        result = execute(call.name, validated_input)
        results.append({call_id: call.id, output: result})
    messages.append(tool_results(results))
    response = llm.call(messages, tools_by_name)
```

### Tool Description Best Practices

The model selects tools based on descriptions. Write them well:

1. **Start with the verb** -- "Get", "Create", "Search", "Delete" -- not "This tool is used to..."
2. **State what it returns** -- "Returns a JSON object with temperature, humidity, and conditions"
3. **Include constraints** -- "Maximum 100 results per call" or "Requires admin permissions"
4. **Add examples in the description** -- "City name, e.g., 'San Francisco' or 'London, UK'"
5. **Avoid overlap** -- if two tools sound similar, clarify when to use each

### Schema Design Patterns

| Pattern | When to use | Example |
|---|---|---|
| **Required-only params** | Simple tools | `{city: string}` |
| **Optional with defaults** | Flexible tools | `{query: string, limit?: int = 10}` |
| **Enum constraints** | Restrict choices | `{status: "open" \| "closed"}` |
| **Nested objects** | Complex inputs | `{filter: {date_range: {start, end}}}` |
| **Descriptions on every field** | Always | `{query: {type: "string", description: "Search query, supports boolean operators"}}` |

### Concrete Example (OpenAI Python SDK)

```python
import json
from openai import OpenAI

client = OpenAI()
model = "gpt-6-luna"
docs = {
    "pagination": "Use a cursor for a stable position in an ordered result set.",
    "sorting": "Use a unique tie-breaker after the primary sort field.",
}
tools = [{
    "type": "function",
    "name": "lookup_docs",
    "description": "Return the reference note for an API design topic.",
    "strict": True,
    "parameters": {
        "type": "object",
        "properties": {"topic": {"type": "string", "enum": list(docs)}},
        "required": ["topic"],
        "additionalProperties": False,
    },
}]

history = [{"role": "user", "content": "Explain how pagination and sorting fit together."}]
response = client.responses.create(
    model=model, reasoning={"effort": "none"},
    input=history, tools=tools, tool_choice="required",
)
if response.status != "completed":
    raise RuntimeError(f"Response stopped early: {response.status}")

# Replay the output, then attach one result to each function call by call_id.
history.extend(response.output)
for call in response.output:
    if call.type != "function_call":
        continue
    try:
        if call.name != "lookup_docs":
            raise ValueError("Unexpected tool.")
        output = {"note": docs[json.loads(call.arguments)["topic"]]}
    except (ValueError, KeyError, TypeError):
        output = {"error": "Invalid tool or topic."}
    history.append({
        "type": "function_call_output",
        "call_id": call.call_id,
        "output": json.dumps(output),
    })

final = client.responses.create(
    model=model, reasoning={"effort": "none"},
    input=history, tools=tools, tool_choice="none",
)
if final.status != "completed" or not final.output_text:
    raise RuntimeError("The model did not return a final answer.")
print(final.output_text)
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| Model picks the wrong tool | Improve tool descriptions; reduce overlap between similar tools |
| Model hallucinates tool arguments | Use strict JSON schemas with enums and constraints; validate before execution |
| Tool errors crash the application | Validate arguments and return a bounded, sanitized tool error. Retry side effects only when the operation is idempotent. |
| Too many tools degrade selection accuracy | Group tools into categories; expose only relevant tools per context (max 10-20) |
| Tool descriptions are vague | Start with a verb, state return format, include an example value |
| Model calls tools unnecessarily | Add "Only use tools when you cannot answer from your knowledge" to the system prompt |

## Key Insight

Tool calling quality is 80% tool descriptions and schemas, 20% model capability -- invest in clear, unambiguous definitions before tuning anything else.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
