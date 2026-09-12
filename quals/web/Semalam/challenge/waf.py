"""Hand-rolled request filter used by the Semalam service.

The filter is intentionally naive: it lowercases the value it receives and
rejects the request if any entry of BLOCKED appears anywhere inside it.
"""

# Tokens that are considered "SQL plumbing" and are therefore refused.
BLOCKED = [
    "union",
    "select",
    "insert",
    "update",
    "delete",
    "drop",
    "alter",
    "create",
    "from",
    "where",
    "having",
    "order",
    "group",
    "limit",
    "offset",
    "or",
    "and",
    "like",
    "glob",
    "between",
    "not ",
    "is ",
    "sleep",
    "benchmark",
    "randomblob",
    "load_extension",
    "pragma",
    "attach",
    "char(",
    "hex(",
    "substr",
    "quote(",
    "printf(",
    "group_concat",
    "information_schema",
    "sqlite_master",
    "sqlite_schema",
    "--",
    "/*",
    "*/",
    ";",
    "=",
    "||",
]

MAX_LEN = 512


class WAFError(Exception):
    """Raised when a value trips the filter."""

    def __init__(self, token: str):
        self.token = token
        super().__init__(f"blocked token {token!r}")


def check(value: str) -> None:
    """Raise WAFError if *value* looks dangerous."""
    if len(value) > MAX_LEN:
        raise WAFError("<value too long>")

    lowered = value.lower()
    for token in BLOCKED:
        if token in lowered:
            raise WAFError(token)
