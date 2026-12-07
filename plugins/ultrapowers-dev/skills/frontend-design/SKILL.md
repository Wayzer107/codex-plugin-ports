---
name: frontend-design
description: Use when designing or implementing web interfaces, with guidance on visual direction, typography, responsive layout, and accessibility.
license: Apache-2.0
---

# Frontend Design

Start with the user's brief, existing design system, and the primary action people visit the interface to take. Use representative content to test the layout before adding visual detail.

## Design and build

1. Decide which element should get attention first and how users reach the next action. Give that element the strongest placement, size, or contrast.
2. Set a small palette, type scale, and spacing system. Follow existing tokens in an established product. For new work, choose typefaces and imagery that suit the subject and keep body text readable.
3. Build the layout from the structure of the content. Use cards for groups that benefit from distinct boundaries, lists for repeated items, and genuine progress indicators for ordered steps.
4. Use motion to communicate changes such as opening a panel or confirming an action. Respect reduced-motion preferences and keep feedback understandable with animations off.
5. Write labels and messages that describe what people can do and what happened. Include empty, loading, error, and success states where the interface needs them.

## Review in context

Check representative narrow and wide layouts with real-length content. Verify keyboard navigation, visible focus, contrast, control labels, and state changes. When browser access is available, inspect the rendered UI and exercise the primary interaction. Fix the issues you observe before polishing decorative details.

## Attribution

Adapted for Codex from [Anthropic's frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design). The workflow and examples were revised for this package. See [LICENSE.txt](LICENSE.txt).
