"""Private message inbox for the contact form.

Messages are saved as small JSON files in a private Vercel Blob store. Nothing here is public:
reading or deleting messages needs the admin key. Without a Blob token (local runs and tests)
messages are kept in memory instead.
"""
import json, os, re
from typing import Dict, List

PREFIX = "inbox/"
_memory: Dict[str, bytes] = {}


def _use_blob() -> bool:
    return bool(os.environ.get("BLOB_READ_WRITE_TOKEN"))


def _blob():
    from vercel.blob import sync as blob  # imported lazily so local runs don't need it
    return blob


def valid_id(msg_id: str) -> bool:
    return bool(re.fullmatch(r"\d{13}-[a-f0-9]{8}", msg_id or ""))


def save(msg_id: str, record: dict) -> None:
    body = json.dumps(record, ensure_ascii=False).encode()
    path = f"{PREFIX}{msg_id}.json"
    if _use_blob():
        _blob().put_blob(path, body, access="private", content_type="application/json")
    else:
        _memory[path] = body


def list_all(limit: int = 200) -> List[dict]:
    out: List[dict] = []
    if _use_blob():
        blob = _blob()
        items = sorted(blob.query_blobs(prefix=PREFIX), key=lambda b: b.pathname, reverse=True)[:limit]
        for item in items:
            try:
                out.append(json.loads(blob.get_blob(item.url, access="private").body))
            except Exception:  # a message that can't be read is skipped, not fatal
                continue
    else:
        for path in sorted(_memory, reverse=True)[:limit]:
            out.append(json.loads(_memory[path]))
    return out


def delete(msg_id: str) -> bool:
    path = f"{PREFIX}{msg_id}.json"
    if _use_blob():
        blob = _blob()
        try:
            blob.delete_blob(path)
        except blob.BlobNotFoundError:
            return False
        return True
    return _memory.pop(path, None) is not None
