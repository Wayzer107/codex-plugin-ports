---
name: multi-agent-handoffs
description: "Use when a conversation spans multiple domains and should be routed between specialized agents based on context."
---

# Multi-Agent Handoffs

A router examines each user message and hands the conversation to the most appropriate specialized agent. The active agent handles the conversation until the topic shifts, then the router redirects. This is the pattern behind multi-department customer support, multi-skill assistants, and triage systems.

## When to Use

- The application covers **multiple distinct domains** (billing, technical support, sales)
- Each domain benefits from a **specialized system prompt, tools, or knowledge base**
- Users naturally shift between topics within a single conversation

## When NOT to Use

- A single system prompt handles all topics well enough
- Topics never overlap or shift mid-conversation
- You need sub-second latency (routing adds a classification step)

## The Pattern

### Pseudocode (language-agnostic)

```
agents = {
    "billing": {system_prompt: "...", tools: [...]},
    "technical": {system_prompt: "...", tools: [...]},
    "sales": {system_prompt: "...", tools: [...]},
}

current_agent = None
conversation_history = []
handoff_count = 0

loop:
    user_message = get_input()
    conversation_history.append(user_message)

    target = router.classify(user_message, current_agent, conversation_history)

    if target != current_agent:
        if handoff_count > MAX_HANDOFFS:
            target = "escalation"  # prevent loops
        summary = summarize_context(conversation_history)
        current_agent = target
        handoff_count += 1

    response = agents[current_agent].call(conversation_history)
    conversation_history.append(response)
```

### Context Preservation Strategies

When handing off between agents, context is often lost. Mitigate this:

1. **Full history passthrough** -- pass the entire conversation to the new agent. Simple but expensive for long conversations.
2. **Summarized handoff** -- summarize the conversation so far and pass it as a preamble to the new agent. Cheaper, but lossy.
3. **Structured handoff object** -- extract key facts (user name, account ID, issue description, steps taken) into a JSON object that accompanies every handoff.
4. **Hybrid** -- pass the structured object plus the last N messages for immediate context.

### Handoff Loop Prevention

Without guardrails, a router can bounce between agents indefinitely:

- **Max handoff count** -- after N handoffs (e.g., 5), escalate to a human or a generalist agent
- **Cooldown** -- once routed to an agent, require at least 2 user messages before allowing a re-route
- **Sticky routing** -- bias toward the current agent unless the classification confidence exceeds a threshold

### Concrete Example (OpenAI Python SDK)

```python
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

MODEL = "gpt-6-luna"

class Route(BaseModel):
    agent: Literal["billing", "technical", "general"]

instructions = {
    "billing": "Explain billing and invoices.",
    "technical": "Help with product setup and troubleshooting.",
    "general": "Answer general product questions.",
}
history = []
current = "general"
handoffs = 0

with OpenAI() as client:
    while True:
        try:
            message = input("> ")
        except EOFError:
            break
        if message.strip().lower() == "/quit":
            break
        history.append({"role": "user", "content": message})

        if handoffs < 5:
            decision = client.responses.parse(
                model=MODEL, reasoning={"effort": "none"},
                instructions="Route this product question.",
                input=f"Current specialist: {current}\nQuestion: {message}",
                text_format=Route,
            )
            route = decision.output_parsed
            if decision.status == "completed" and route and route.agent != current:
                current = route.agent
                handoffs += 1

        response = client.responses.create(
            model=MODEL, instructions=instructions[current], input=history,
        )
        if response.status != "completed" or not response.output_text:
            history.pop()
            print("No reply was produced. Please try again.")
            continue
        history.append({"role": "assistant", "content": response.output_text})
        print(response.output_text)
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| Handoff loop between two agents | Set a max handoff count; add cooldown between re-routes |
| Context lost on handoff | Pass a structured handoff object with key facts; include last N messages |
| Router misclassifies ambiguous messages | Default to the current agent for ambiguous inputs (sticky routing) |
| Specialized agent receives off-topic questions | Include fallback instructions: "If this is outside your domain, say so" |
| Router adds noticeable latency | Use a low-latency model with Structured Outputs, such as [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna). Cache common classifications. |

## Key Insight

Handoff quality depends more on what context you transfer between agents than on how accurately you route -- invest in the handoff object, not just the classifier.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
