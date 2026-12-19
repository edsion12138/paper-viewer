"""Integration tests for the read-only Agent handoff."""
import json
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))
import live_server as ls
import read_comments as rc
import scan_project as sp


class HandoffTests(unittest.TestCase):
    def test_selection(self):
        state = dict(manuscripts=[dict(curr_rel="a", content_hash="abc", prev_rel="b")],
                     figures=[dict(label="F", rel_path="f", size=3, mtime="t")],
                     comment_results={k: dict(resolution=k) for k in
                                      ("partial", "applied", "rejected", "needs_confirm")})

        def entry(cid, kind="heading", source="a", **kw):
            return dict(comment_id=cid, file=source, target_type=kind, **kw)

        items = [entry("first"), entry("partial"), entry("old", source="b"),
                 entry("stale", content_hash="bad"), entry("needs_confirm"),
                 entry("rejected"), entry("applied"), entry("diff", "revision", baseline="wrong"),
                 entry("changed", "figure", "f", figure="F", region=[1,2,3,4], figure_version="old"),
                 entry("wrong", "figure", "gone", figure="F")]
        result = rc.select_comments(state, items, latest=True)
        self.assertEqual(result["pending_count"], 2)
        self.assertEqual(result["comments"][0]["receipt"]["resolution"], "partial")
        self.assertEqual([i["comment_id"] for i in result["inactive_comments"]], ["old", "wrong"])
        self.assertEqual(len(result["review_required"]), 5)
        self.assertEqual(rc.select_comments(state, items, ids=["first"])["comments"], items[:1])
        with self.assertRaises(ValueError):
            rc.select_comments(state, items, ids=["missing"])

    def test_live_roundtrip(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "paper"
            shutil.copytree(SCRIPTS.parent / "fixtures/synthetic-paper", root)
            inbox = Path(tmp) / "comments.json"
            state = ls.LiveWorkbenchState(root=root, inbox_path=inbox, skip_dirs=sp.SKIP_DIRS,
                                          analyze_fn=sp.analyze_project, payload_fn=sp.build_workbench_payload,
                                          template_path=SCRIPTS.parent / "templates/workbench.html")
            server = ls.create_live_server(state, port=0)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = f"http://127.0.0.1:{server.server_port}"
            try:
                data = rc.get_json(url, "/api/state")
                ms = next(m for m in data["manuscripts"] if not m.get("is_readonly"))
                fig = data["figures"][0]
                comments = []
                for kind in "paragraph figure document title heading section range linked gap revision caption table cell".split():
                    comments.append(dict(comment_id="qa-"+kind, body="test", target_type=kind,
                                         file=fig["rel_path"] if kind=="figure" else ms["curr_rel"],
                                         figure=fig["label"], content_hash=ms["content_hash"],
                                         baseline=ms.get("prev_rel") or ms.get("pair_label") or "",
                                         points=[dict(section_id="s", para_index=i) for i in range(2)],
                                         row=1, column=2, diff_index=0, before="A", after="B"))
                self.assertEqual(state.write_comments(comments, 0, {})[0], 200)
                before = inbox.read_bytes()
                result = rc.read_handoff(url, root, inbox, revision=1)
                self.assertEqual(len(result["comments"]), 13)
                self.assertEqual(len(result["comments"][7]["points"]), 2)
                self.assertEqual(rc.read_handoff(url, root, inbox, latest=2)["comments"], result["comments"][-2:])
                for target, box, rev in [(root, inbox, 0), (root.parent, inbox, 1), (root, root, 1)]:
                    with self.assertRaises(ValueError):
                        rc.read_handoff(url, target, box, revision=rev)
                ledger = root / "outputs/revision_ledger.jsonl"
                with ledger.open("a", encoding="utf8") as out:
                    for c in comments:
                        out.write("\n"+json.dumps(dict(event_id="ack-"+c["comment_id"], event_type="comment_result",
                                                       comment_id=c["comment_id"], resolution="applied", to_version=data["version_tag"])))
                self.assertEqual(rc.read_handoff(url, root, inbox)["comments"], [])
                self.assertEqual(inbox.read_bytes(), before)
            finally:
                server.shutdown()
                thread.join()
                server.server_close()
