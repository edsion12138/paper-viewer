"""Opt-in offline Markdown editor; never modifies the source from Python."""
import base64
import json
from pathlib import Path

MAX_MD = 4 * 1024 * 1024


def read_edit_source(path):
    with path.open("rb") as stream:
        data = stream.read(MAX_MD + 1)
    if len(data) > MAX_MD or b"\x00" in data:
        raise ValueError("Current Markdown must be UTF-8 text and at most 4 MiB.")
    data.decode("utf-8-sig")
    return data


def append_editor(page, source_path, captured, *, live=False, rel=None):
    if read_edit_source(source_path) != captured:
        raise ValueError("Current Markdown changed during render. Please regenerate.")
    if page.count("</body>") != 1:
        raise ValueError("Cannot insert editor into the viewer template.")
    if not live:
        return _append_offline(page, source_path, captured, rel)
    meta = json.dumps({"name": source_path.name, "live": live, "rel": rel,
                       "original": base64.b64encode(captured).decode("ascii")},
                      ensure_ascii=True).replace("<", "\\u003c")
    panel_path = Path(__file__).resolve().parent.parent / "templates" / "markdown_editor.html"
    panel = panel_path.read_text(encoding="utf-8")
    if live and rel:
        panel += "\n" + panel_path.with_name("inline_markdown_editor.html").read_text(encoding="utf-8")
    script = '<script type="application/json" id="spve-data">' + meta + "</script>\n"
    return page.replace("</body>", script + panel + "\n</body>", 1)


def _offline_map(source, ms):
    from scan_project import split_into_sections, short_hash, HEADING_RE
    from rich_render import table_cells, is_markdown_table
    import re

    if short_hash(source) != ms["content_hash"]:
        raise ValueError("当前稿与对照快照不一致，请重新生成。")
    text = source.lstrip("\ufeff").replace("\r\n", "\n")
    lines = text.split("\n")
    if lines[:len(text.splitlines())] != text.splitlines():
        raise ValueError("存在混合换行符，无法安全定位行号。")
    spans = []
    groups = split_into_sections(text, spans)
    heads = {i: a for k, a, b, i in (v for v in spans if v[0] == "h")}
    positions = iter(v for v in spans if v[0] == "p")
    sections = [s for s in ms["sections"] if not s.get("old_only")]
    if len(groups) != len(sections):
        raise ValueError("章节映射不一致，已停止生成可编辑页。")
    records = []
    for j, ((title, paras), sec) in enumerate(zip(groups, sections)):
        sid = sec["id"]
        if j in heads:
            a = heads[j]
            match = HEADING_RE.fullmatch(lines[a])
            if match and match[2] == title:
                records.append(dict(id=f"h{a}", sid=sid, k="h", a=a, b=a+1, text=title, level=len(match[1])))
        actual = [p for p in sec["paragraphs"] if p["kind"] != "delete"]
        if title != sec["heading"] or len(paras) != len(actual):
            raise ValueError("段落映射不一致，已停止生成可编辑页。")
        for ix, (value, p) in enumerate(zip(paras, actual)):
            _, a, b = next(positions)
            if ix != p["target_idx"]:
                raise ValueError("段落序号不连续。")
            r = dict(id=f"p{a}", k="r", sid=sid, a=a, b=b, index=p["idx"])
            records.append(r)
            raw = "\n".join(lines[a:b])
            if raw.strip() != value:
                continue
            if p["block_kind"] == "table" and is_markdown_table(value):
                rows = table_cells(value)
                if rows[0] and all(len(row)==len(rows[0]) for row in rows):
                    r.update(k="t", align=rows.pop(1), rows=[
                        [dict(id=f"c{a}_{y}_{x}", text=t) for x,t in enumerate(row)]
                        for y,row in enumerate(rows)])
            elif (p["block_kind"]=="text" and a+1==b and
                  not re.match(r"^(?:[#>|!]|\[\^.+?\]:|[-+*]\s|\d+[.)]\s|~~~|\x60\x60\x60|<)",value)):
                bold = len(value)>4 and value.startswith("**") and value.endswith("**")
                inner = value[2:-2] if bold else value
                if inner == p["plain"] and not re.search(r"\x60|\$\$|!\[",inner):
                    r.update(k="p", text=inner, bold=bold)
    return records


def _append_offline(page, source_path, captured, rel):
    import re
    payload = json.loads(re.search(r'<script id="workbench-data" type="application/json">(.*?)</script>',page,re.S)[1])
    ms = next((m for m in payload["manuscripts"] if m["curr_rel"] == (rel or source_path.name)), None)
    if not ms or payload.get("share_mode"):
        raise ValueError("未找到可编辑的当前主稿。")
    source = captured.decode("utf-8")
    if "\r" in source.replace("\r\n","") or ("\r\n" in source and "\n" in source.replace("\r\n","")):
        raise ValueError("换行符不统一，请先核对原稿。")
    config = {"rel":ms["curr_rel"], "source":source, "blocks":_offline_map(source,ms)}
    template = Path(__file__).resolve().parent.parent / "templates" / "offline_editor.js"
    js = template.read_text(encoding="utf-8")
    if page.count("/*paper-editor*/") != 1 or "</script" in js.lower():
        raise ValueError("离线模板不匹配。")
    config_json = json.dumps(config,ensure_ascii=False).replace("<",r"\u003c")
    return page.replace("/*paper-editor*/", "const paperConfig="+config_json+";\n"+js, 1)
