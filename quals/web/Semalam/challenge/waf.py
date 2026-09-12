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
    def __init__(self, token: str):
        self.token = token
        super().__init__(f"blocked token {token!r}")


def check(value: str) -> None:
    if len(value) > MAX_LEN:
        raise WAFError("<value too long>")

    lowered = value.lower()
    for token in BLOCKED:
        if token in lowered:
            raise WAFError(token)
