"""Text helpers."""


def greet(name: str) -> str:
    """Return a greeting without extra spaces."""
    return f"Hello, {' '.join(name.split())}!"
