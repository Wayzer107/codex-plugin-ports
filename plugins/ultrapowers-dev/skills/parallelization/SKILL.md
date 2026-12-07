---
name: parallelization
description: "Use when the same input needs multiple independent analyses, or the same task should be run multiple times for voting or redundancy."
---

# Parallelization

Fan-out a task to multiple LLM calls running concurrently, then fan-in by aggregating, voting, or merging the results. This covers two main patterns: **sectioning** (different prompts, same input) and **voting** (same prompt, same input, multiple runs).

## When to Use

- **Sectioning**: the input needs analysis from multiple angles (e.g., sentiment + factuality + toxicity)
- **Voting**: you need higher reliability than a single call provides (e.g., content moderation, classification)
- **Batch processing**: many independent items need the same transformation

## When NOT to Use

- Steps are dependent on each other (use a chain or DAG)
- A single call is already reliable enough -- parallelization adds cost
- The aggregation logic is more complex than the task itself

## The Pattern

### Pseudocode (language-agnostic)

```
# Sectioning: different analysis on same input
function section(input, analyzers):
    tasks = [analyzer.call(input) for analyzer in analyzers]
    results = run_in_parallel(tasks)
    return aggregate(results)

# Voting: same analysis, multiple runs
function vote(input, prompt, n_votes):
    tasks = [llm.call(prompt, input) for _ in range(n_votes)]
    results = run_in_parallel(tasks)
    return majority_vote(results)
```

### Error Handling for Partial Failures

Not all parallel calls will succeed. Apply these strategies:

1. **Quorum** -- require M of N calls to succeed (e.g., 3 of 5 votes). If fewer succeed, report low confidence rather than failing.
2. **Retry with backoff** -- retry failed calls once with exponential backoff before giving up.
3. **Graceful degradation** -- in sectioning, return results from successful analyzers and note which ones failed.
4. **Timeout per call** -- set individual timeouts so one slow call does not block the entire fan-in.

### Rate Limiting

When fanning out to many concurrent calls:
- Use a semaphore to cap concurrency (e.g., max 10 concurrent API calls)
- Respect API rate limits -- batch into waves if needed
- Consider using smaller/faster models for voting tasks to reduce cost and latency

### Concrete Example (OpenAI Python SDK)

```python
import asyncio
from openai import AsyncOpenAI, OpenAIError

async def parallel_review(text: str) -> dict:
    analyzers = {
        "clarity": "Review this text for clarity.",
        "accuracy": "Flag factual claims that need evidence.",
        "tone": "Review whether the tone fits a technical audience.",
    }
    limit = asyncio.Semaphore(5)

    async with AsyncOpenAI() as client:
        async def analyze(instructions: str) -> str:
            async with limit:
                response = await client.responses.create(
                    model="gpt-6-luna", reasoning={"effort": "none"},
                    instructions=instructions,
                    input=text, max_output_tokens=512,
                )
                if response.status != "completed" or not response.output_text:
                    raise RuntimeError("Review did not return text.")
                return response.output_text

        outcomes = await asyncio.gather(
            *(analyze(prompt) for prompt in analyzers.values()),
            return_exceptions=True,
        )

    results, failures = {}, {}
    for name, outcome in zip(analyzers, outcomes):
        if isinstance(outcome, (OpenAIError, RuntimeError)):
            failures[name] = type(outcome).__name__
        elif isinstance(outcome, BaseException):
            raise outcome
        else:
            results[name] = outcome
    return {"results": results, "failures": failures}

print(asyncio.run(parallel_review("Cursor pagination resumes after a known position.")))
```

## Common Pitfalls

| Pitfall | Fix |
|---|---|
| One failed call causes total failure | Use quorum or graceful degradation; never require 100% success |
| Hitting API rate limits | Use a semaphore; batch into waves; consider cheaper models for voting |
| Voting on open-ended outputs (no clear majority) | Constrain outputs to categories or scores; use structured output schemas |
| Aggregation discards minority insights | In sectioning, preserve all results; in voting, log dissenting outputs for review |
| Cost blowup from too many parallel calls | Set a budget: N calls x cost-per-call. Use voting only where single-call reliability is genuinely insufficient |

## Key Insight

Parallelization multiplies cost linearly but can improve quality logarithmically -- use it surgically where reliability matters, not as a default.

## Attribution
**Original** -- Datatide, MIT licensed. Inspired by [Anthropic agent patterns documentation](https://docs.anthropic.com/en/docs/build-with-claude/agent-patterns).
