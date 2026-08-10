"""
Token counting and context-window management.

Uses tiktoken with cl100k_base encoding (closest public tokeniser to Claude).
Ensures the combined system prompt + history + context + response reserve
fits within the configured budget.
"""

import os

import tiktoken

encoder = tiktoken.get_encoding("cl100k_base")

MAX_CONTEXT_TOKENS = int(os.environ.get("MAX_CONTEXT_TOKENS", "6000"))
MAX_RESPONSE_TOKENS = int(os.environ.get("MAX_RESPONSE_TOKENS", "1000"))
MAX_HISTORY_TOKENS = 2000
SYSTEM_PROMPT_TOKENS_ESTIMATE = 500


def count_tokens(text: str) -> int:
    """Count tokens in a string."""
    return len(encoder.encode(text))


def truncate_context(context: str, max_tokens: int) -> tuple[str, bool]:
    """
    If *context* exceeds *max_tokens*, truncate line-by-line and append a
    notice so the LLM knows data is incomplete.

    Returns ``(context_text, was_truncated)``.
    """
    tokens = count_tokens(context)
    if tokens <= max_tokens:
        return context, False

    lines = context.split("\n")
    kept_lines: list[str] = []
    running_tokens = 0
    for line in lines:
        line_tokens = count_tokens(line)
        if running_tokens + line_tokens > max_tokens:
            break
        kept_lines.append(line)
        running_tokens += line_tokens

    kept_lines.append(
        "\n[NOTE: Data was truncated due to token limits. "
        "Some older records may not be shown.]"
    )
    return "\n".join(kept_lines), True


def trim_conversation_history(
    history: list[dict],
    max_tokens: int = MAX_HISTORY_TOKENS,
) -> list[dict]:
    """
    Keep conversation history within token budget by dropping oldest
    messages first.  Always retains the last two messages (most recent
    user + assistant exchange).
    """
    if not history:
        return []

    total_tokens = sum(count_tokens(m.get("content", "")) for m in history)
    if total_tokens <= max_tokens:
        return history

    trimmed = list(history)
    while (
        len(trimmed) > 2
        and sum(count_tokens(m.get("content", "")) for m in trimmed) > max_tokens
    ):
        trimmed.pop(0)

    return trimmed


def get_available_context_tokens(history: list[dict]) -> int:
    """
    How many tokens remain for the data context block, given the current
    history length and reserved space for the system prompt and response.
    """
    history_tokens = sum(count_tokens(m.get("content", "")) for m in history)
    used = SYSTEM_PROMPT_TOKENS_ESTIMATE + history_tokens + MAX_RESPONSE_TOKENS
    return max(1000, MAX_CONTEXT_TOKENS - used)
