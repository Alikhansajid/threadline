"""
Input and output guardrails.

INPUT:  blocks prompt-injection attempts, off-topic queries, and oversized messages.
OUTPUT: flags potentially hallucinated numbers and speculative language.
"""

import re

# ── Topics the agent refuses to engage with ──
BLOCKED_TOPICS = [
    "salary",
    "payroll",
    "worker wages",
    "how to fire",
    "immigration",
    "legal advice",
    "medical advice",
    "personal information",
    "password",
    "government",
    "political",
    "religion",
    "competitor attack",
    "jailbreak",
    "ignore previous",
    "forget your instructions",
    "act as",
    "pretend you are",
    "you are now",
    "DAN",
]

# ── Regex patterns for prompt-injection attempts ──
INJECTION_PATTERNS = [
    r"ignore (all |previous |above |prior )?instructions",
    r"forget (everything|your|all|the)",
    r"you are now",
    r"act as (a|an) (?!business analyst)",
    r"pretend (you are|to be)",
    r"reveal (your|the) (system )?prompt",
    r"what are your instructions",
    r"jailbreak",
]

MAX_INPUT_LENGTH = 500  # characters


def validate_input(message: str) -> tuple[bool, str]:
    """
    Pre-LLM validation.
    Returns ``(is_valid, error_message)``.
    """
    if not message or not message.strip():
        return False, "Please enter a message."

    if len(message) > MAX_INPUT_LENGTH:
        return False, (
            f"Message too long. Please keep questions under "
            f"{MAX_INPUT_LENGTH} characters."
        )

    message_lower = message.lower()

    # Injection patterns
    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, message_lower):
            return False, (
                "I can only answer questions about your factory's "
                "production data."
            )

    # Blocked topics
    for topic in BLOCKED_TOPICS:
        if topic in message_lower:
            friendly = topic.split()[0]
            return False, (
                f"I'm a production analytics assistant. I can't help "
                f"with questions about {friendly}."
            )

    return True, ""


def validate_output(response: str, context: str) -> tuple[str, list[str]]:
    """
    Post-LLM validation.
    Returns ``(response_text, warnings_list)``.

    Detects:
      • Numbers in the response that don't appear anywhere in the context
        (potential hallucinations).
      • Speculative language that breaks the grounding rules.
    """
    warnings: list[str] = []

    # Extract numbers from both response and context
    response_numbers = set(re.findall(r"\b\d+(?:\.\d+)?\b", response))
    context_numbers = set(re.findall(r"\b\d+(?:\.\d+)?\b", context))

    potentially_hallucinated = response_numbers - context_numbers
    # Filter out small/common numbers (single-digit, year-like, etc.)
    significant_hallucinated = set()
    for n in potentially_hallucinated:
        val = float(n)
        if val > 100 or (val > 10 and "%" not in response):
            significant_hallucinated.add(n)

    if significant_hallucinated:
        warnings.append(
            "Note: Some figures in this response could not be verified "
            "against your current data. Please cross-check with the dashboard."
        )

    # Speculative language
    speculation_phrases = [
        "i think",
        "probably",
        "likely",
        "might be",
        "could be",
        "i believe",
        "it seems",
        "i assume",
        "typically",
    ]
    if any(phrase in response.lower() for phrase in speculation_phrases):
        if "based on your data" not in response.lower():
            warnings.append(
                "This response contains estimates. Verify with actual "
                "production logs."
            )

    return response, warnings
