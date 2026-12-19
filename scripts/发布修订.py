"""工作台逐条回应发布入口。把每条已提交批注的回应与本轮稿件一起交付。"""
import argparse
import json
from pathlib import Path

import handoff



def replies(folder, record, new):
    uid = record["id"]
    pack = handoff.read(folder / "03_待修订" / uid / "待处理批注.json")
    ids = {c["comment_id"] for c in pack["comments"]}
    if len(ids) != len(pack["comments"]) or len(ids) != record["count"] or not all(ids):
        raise ValueError("提交的批注编号重复或数量不符")
    key = new.relative_to(root).as_posix()
    rows = []
    if ids:
        with (root / "outputs/revision_ledger.jsonl").open(encoding="utf-8-sig") as log:
            rows = [json.loads(line) for line in log if line.strip()]
    revisions = {r["event_id"]: r for r in rows if r.get("event_type") == "revision"
                 and r.get("file", "").replace("\\", "/") == key and r.get("comment_id") in ids}
    lines = new.read_text(encoding="utf-8-sig").splitlines()
    answers = {}
    for e in rows:
        if e.get("event_type") != "comment_result":
            continue
        rev = revisions.get(e.get("ref_revision_id"))
        if not rev or rev["comment_id"] != e.get("comment_id") or rev.get("to_version") != e.get("to_version"):
            continue
        cid = e["comment_id"]
        status = e.get("resolution")
        why = (e.get("why") or "").strip()
        if status not in {"applied", "partial", "rejected", "needs_confirm"} or not why:
            raise ValueError(f"{cid} 缺少有效状态或具体回应")
        anchor = rev.get("anchor") or {}
        quote = (anchor.get("quote") or rev.get("after_snippet") or "").strip()
        hits = [i for i, line in enumerate(lines, 1) if quote and quote in line]
        if len(hits) > 1 and anchor.get("line") in hits:
            hits = [anchor["line"]]
        if len(hits) != 1:
            raise ValueError(f"{cid} 请填写修订稿内能唯一定位的原句，或补充 anchor.line 行号")
        answers[cid] = dict(resolution=status, why=why, section=rev.get("section", ""),
                            line=hits[0], quote=quote, basis=e.get("basis", ""), note=e.get("note", ""))
    if ids - answers.keys():
        raise ValueError("以下批注尚无本轮回应，未发布：" + "、".join(sorted(ids - answers.keys())))
    return dict(task=uid, comments=record["comments"], manuscript=handoff.sha(new), items=answers)


def publish(chapter, task, new):
    group = list(handoff.submitted(root, chapter))
    if len(group) != 1 or group[0][-1]["id"] != task:
        raise ValueError("找不到所选章节的待修订任务")
    _, folder, index, _, record = group[0]
    dest = handoff.inside(folder, "04_AI修订稿/" + task)
    new = new.resolve()
    if new != dest / ("第%d轮修订稿.md" % (len(index["rounds"]) + 1)):
        raise ValueError("请使用待办中指定的修订稿路径")
    result = replies(folder, record, new)
    handoff.save(dest / "批注回应.json", result)
    handoff.publish(root, chapter, task, new)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path)
    parser.add_argument("--chapter", required=True)
    parser.add_argument("--task", required=True)
    parser.add_argument("--new", required=True, type=Path)
    args = parser.parse_args()
    root = args.root.resolve()
    publish(args.chapter, args.task, args.new)
