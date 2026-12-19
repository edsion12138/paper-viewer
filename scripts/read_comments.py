"""Read authorized live review comments without modifying the project or inbox."""
import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, ProxyHandler, build_opener


class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get_json(viewer, endpoint):
    opener = build_opener(ProxyHandler({}), LocalOnly())
    with opener.open(viewer + endpoint, timeout=8) as response:
        result = json.load(response)
    if not isinstance(result, dict):
        raise ValueError(f"看板在 {endpoint} 返回了意外格式。")
    return result


def comment_time(comment):
    value = comment.get("created_at", "").replace("Z", "+00:00")
    try:
        timestamp = datetime.fromisoformat(value)
    except ValueError:
        timestamp = datetime.min
    return timestamp if timestamp.tzinfo else timestamp.replace(tzinfo=timezone.utc)


def read_handoff(viewer, project, inbox, *, latest=False, revision=None, ids=()):
    viewer = viewer.rstrip("/")
    if not re.fullmatch(r"http://127\.0\.0\.1:[0-9]{1,5}", viewer):
        raise ValueError("仅支持本机看板 http://127.0.0.1:端口")
    project, inbox = Path(project).resolve(), Path(inbox).resolve()
    state = get_json(viewer, "/api/state")
    live = state.get("live") or {}
    active_manuscripts = {
        item["curr_rel"] for item in state["manuscripts"] if not item.get("is_readonly")
    }
    active_files = {
        item["rel_path"]: Path(item["abs_path"]).resolve()
        for item in state["active_files"]
    }
    if (
        not live.get("enabled")
        or Path(live["inbox_path"]).resolve() != inbox.resolve()
        or not active_manuscripts
        or any(not (project / rel).resolve().is_relative_to(project)
               or active_files.get(rel) != (project / rel).resolve() for rel in active_manuscripts)
    ):
        raise ValueError("当前地址没有打开匹配的项目和收件箱。")

    packet = get_json(viewer, "/api/comments")
    if Path(packet["inbox_path"]).resolve() != inbox.resolve():
        raise ValueError("看板收件箱已切换，请重新读取。")

    if revision is not None and revision != packet["revision"]:
        raise ValueError("收件箱版本已变更，请重新核对批注。")
    result = select_comments(state, packet["comments"], latest, ids)
    return dict(result, project_root=str(project), inbox_path=str(inbox),
                version=state["version_tag"], revision=packet["revision"],
                current_manuscripts=sorted(active_manuscripts), rev_token=live.get("rev_token"))


def select_comments(state, comments, latest=False, ids=()):
    manuscripts = {m["curr_rel"]: m for m in state["manuscripts"] if not m.get("is_readonly")}
    figures = {(f["label"], f["rel_path"]): f for f in state["figures"]}
    receipts = state.get("comment_results") or {}
    current, inactive, review = [], [], []
    allowed = set(ids)
    seen = set()
    for item in comments:
        cid, source = item["comment_id"], item.get("file")
        if allowed and cid not in allowed:
            continue
        if cid in seen:
            raise ValueError("批注 ID 重复，请核对收件箱。")
        seen.add(cid)
        receipt = receipts.get(cid, {})
        status = receipt.get("resolution")
        if status == "applied":
            continue
        meta = dict(comment_id=cid, file=source, target_type=item["target_type"],
                    resolution=status)
        if item["target_type"] == "figure":
            figure = figures.get((item.get("figure"), source))
            active = figure is not None
            if active and item.get("region") and item.get("figure_version"):
                version = f"{figure['size']}|{figure['mtime']}"
                if item["figure_version"] != version:
                    review.append(dict(meta, reason="figure_changed"))
                    continue
        else:
            ms = manuscripts.get(source)
            active = ms is not None
            if active and item.get("content_hash") and item["content_hash"] != ms.get("content_hash"):
                review.append(dict(meta, reason="content_changed"))
                continue
            if (active and item["target_type"] == "revision"
                    and item.get("baseline") != (ms.get("prev_rel") or ms.get("pair_label") or "")):
                review.append(dict(meta, reason="baseline_changed"))
                continue
        if not active:
            inactive.append(meta)
        elif status in ("needs_confirm", "rejected"):
            review.append(dict(meta, reason=status))
        else:
            current.append(dict(item, receipt=receipt) if receipt else item)
    if allowed - seen:
        raise ValueError("指定的批注 ID 不在当前收件箱内。")
    count = len(current)
    if latest:
        current = sorted(current, key=comment_time)[-int(latest):]
    return dict(comments=current, pending_count=count, inactive_comments=inactive,
                review_required=review)


def main(defaults=None):
    parser = argparse.ArgumentParser(description=__doc__)
    if defaults is None:
        parser.add_argument("--viewer", required=True)
        parser.add_argument("--root", type=Path, required=True)
        parser.add_argument("--inbox", type=Path, required=True)
    parser.add_argument("--latest", nargs="?", const=1, type=int, metavar="N")
    parser.add_argument("--revision", type=int)
    parser.add_argument("--comment-id", action="append", default=[])
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.latest is not None and args.latest < 1:
        parser.error("--latest 需要正整数")
    try:
        target = defaults or (args.viewer, args.root, args.inbox)
        data = read_handoff(*target, latest=args.latest, revision=args.revision, ids=args.comment_id)
    except (URLError, OSError, ValueError, KeyError, TypeError) as error:
        print(f"无法读取看板批注。{error}", file=sys.stderr)
        return 1
    if not args.check:
        print(json.dumps(data, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
