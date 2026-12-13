"""Small text helpers: HTML to plain text, safe parsing of numbers and dates."""

from __future__ import annotations

import html
import re
from datetime import UTC, datetime
from html.parser import HTMLParser

_BLOCK_TAGS = {"p", "br", "li", "ul", "ol", "div", "h1", "h2", "h3", "h4", "h5", "h6", "tr"}
MAX_DESCRIPTION_CHARS = 12_000


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs) -> None:  # noqa: ANN001
        if tag in {"script", "style"}:
            self._skip += 1
        elif tag == "li":
            self.parts.append("\n• ")
        elif tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style"} and self._skip:
            self._skip -= 1
        elif tag in _BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def html_to_text(value: str | None, limit: int = MAX_DESCRIPTION_CHARS) -> str:
    """Convert job-description HTML to readable plain text (never returns HTML)."""
    if not value:
        return ""
    parser = _TextExtractor()
    try:
        parser.feed(html.unescape(value) if "&lt;" in value else value)
        parser.close()
        text = "".join(parser.parts)
    except Exception:  # malformed HTML: fall back to stripping tags
        text = re.sub(r"<[^>]+>", " ", value)
    text = re.sub(r"[ \t\r\f\v]+", " ", text)
    text = re.sub(r"\n\s*\n\s*(\n\s*)+", "\n\n", text)
    text = "\n".join(line.strip() for line in text.splitlines()).strip()
    return text[:limit]


def to_float(value) -> float | None:  # noqa: ANN001
    """Parse a salary-like number; 0 and junk become None."""
    if value in (None, "", "0", 0):
        return None
    try:
        number = float(str(value).replace(",", ""))
    except ValueError:
        return None
    return number if number > 0 else None


def parse_datetime(value) -> datetime | None:  # noqa: ANN001
    """Accept unix seconds, ISO 8601 strings (with or without zone) or RFC 822 (RSS)."""
    if value in (None, ""):
        return None
    if isinstance(value, (int, float)) or (isinstance(value, str) and value.isdigit()):
        return datetime.fromtimestamp(int(value), tz=UTC)
    text = str(value).strip()
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        from email.utils import parsedate_to_datetime

        try:
            parsed = parsedate_to_datetime(text)
        except (TypeError, ValueError):
            return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def normalize_key(value: str) -> str:
    """Lower-case alphanumerics only, for duplicate detection across sources."""
    value = re.sub(r"\(.*?\)", " ", value.lower())
    value = re.sub(r"\b(inc|llc|ltd|gmbh|corp|co|limited|remote)\b", " ", value)
    return re.sub(r"[^a-z0-9]+", "", value)
