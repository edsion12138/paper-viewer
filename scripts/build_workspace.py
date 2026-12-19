"""从作者指定的章节清单构建单文件离线审阅工作台。"""
import argparse
import json
import shutil
import tempfile
from pathlib import Path, PurePosixPath

import scan_project as sp
from markdown_editor import read_edit_source, _offline_map


def make_book(spec, parent):
    book = {"title": spec["title"], "chapters": []}
    for ci, ch in enumerate(spec["chapters"]):
        group = {"title": ch["title"], "versions": []}
        book["chapters"].append(group)
        prior = []
        for vi, v in enumerate(ch["versions"]):
            src = (parent / v["path"]).resolve(strict=True)
            if src.suffix.lower() not in {".docx", ".md"} or not src.is_file():
                raise ValueError("版本须为 .md 或 .docx 文件")
            label = v.get("label") or src.stem
            prev = prior[-1] if prior else None
            with tempfile.TemporaryDirectory(prefix="paper-viewer-") as temp:
                root = Path(temp)
                shutil.copy2(src, root / src.name)
                baseline = None
                if prev:
                    baseline = "previous/" + prev["name"]
                    (root / "previous").mkdir()
                    shutil.copy2(prev["path"], root / baseline)
                assets = v.get("assets", [])
                folders = set()
                for name in assets:
                    rel = PurePosixPath(name.replace("\\", "/"))
                    if rel.is_absolute() or ".." in rel.parts or ":" in str(rel) or rel.suffix.lower() not in sp.IMAGE_EXTS:
                        raise ValueError("图件须使用本版目录内的相对路径")
                    asset = (src.parent / rel).resolve(strict=True)
                    if not asset.is_relative_to(src.parent):
                        raise ValueError("图件超出版本目录")
                    target = root / rel
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(asset, target)
                    folders.add(rel.parts[0])
                folder = next(iter(folders)) if len(folders) == 1 else None
                model = sp.analyze_project(root, manuscript_override=src.name, baseline_override=baseline,
                    fig_dir_override=folder if folder and (root / folder).is_dir() else None)
                if len(model["diffs"]) != 1 or model["diffs"][0].curr_rel != src.name:
                    raise ValueError(f"本版未唯一识别 {src.name}")
                raw = sp.read_manuscript_text(root,root/src.name)
                if not raw or (prev and not model["diffs"][0].prev_rel):
                    raise ValueError(f"无法读取指定对照 {src.name}")
                model.update(project_name=ch["title"],project_id=sp.short_hash(
                    f"{book['title']}|{ci}|{ch['title']}|{vi}|{src}|{sp.short_hash(raw)}"),version_tag=label)
                model.update(archives=[],archive_cmd="",companions=[],word_index={})
                data = sp.build_workbench_payload(model)
                data.update(active_files=[],timeline=[])
                ms = data["manuscripts"][0]
                ms["pair_label"] = prev["label"]+" → "+label if prev else label
                ms["all_versions"] = []
                if prev:
                    ms["compare_baselines"][0].update(display_label=prev["label"],label=prev["label"],pair_label=ms["pair_label"])
                for j, old in reversed(list(enumerate(prior[:-1]))):
                    old_text = old["text"]
                    if old["name"].lower().endswith(".docx") and src.suffix.lower()==".md":
                        old_text = sp.align_word_headings(old_text,raw)
                    secs=sp.compute_document_sections(old_text,raw)
                    ms["compare_baselines"].append(dict(id=f"past-{j}", label=old["label"], display_label=old["label"],
                        pair_label=old["label"]+" → "+label,prev_rel=old["name"],source_kind="version",use_primary=False,
                        total_added=sum(s.added_units for s in secs),total_deleted=sum(s.deleted_units for s in secs),
                        sections=sp._serialize_diff_sections(secs,{}, {}, {f["label"] for f in data["figures"]},compact=True)))
                entry = {"name":src.name,"label":label,"date":data["latest_date"],"data":data}
                if src.suffix.lower()==".md" and vi==len(ch["versions"])-1:
                    source=read_edit_source(root/src.name).decode("utf-8")
                    entry["editor"]=dict(source=source,rel=src.name,blocks=_offline_map(source,ms))
                for f in data["figures"]:
                    for k in ("thumb_src","full_src"):
                        if f.get(k,"").startswith("file:"):
                            f[k]=""
                group["versions"].append(entry)
                prior.append(dict(label=label,name=src.name,text=raw,path=src))
        if not prior:
            raise ValueError("章节未提供任何版本")
    if not book["chapters"]:
        raise ValueError("未指定章节")
    return book


def render_book(book):
    template=Path(__file__).resolve().parents[1]/"templates"
    page=sp.render_workspace(template/"workbench.html",{"paper_book":book},book["title"]+" · Paper Viewer")
    if book.get("handoff"):
        js = (template / "handoff.js").read_text(encoding="utf-8")
    else:
        js = "\n".join((template / name).read_text(encoding="utf-8") for name in ("import.js", "library.js"))
    header, tag, code = page.partition("</script>")
    page = header + tag + code.replace("window.localStorage.", "localStorage.").replace("/*paper-directory*/", js, 1)
    page = page.replace("/*paper-connect*/", "pvLink.mount();", 1)
    editor=(template/"offline_editor.js").read_text(encoding="utf-8")
    return page.replace("/*paper-editor*/","if(pvEntry.editor){const paperConfig=pvEntry.editor;\n"+editor+"\n}",1)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest",required=True,type=Path)
    parser.add_argument("--out",required=True,type=Path)
    args=parser.parse_args()
    spec=json.loads(args.manifest.read_text(encoding="utf-8-sig"))
    dest=args.out.resolve()
    if dest.suffix.lower()!=".html" or dest.exists():
        parser.error("请指定新的 HTML 输出文件")
    for ch in spec["chapters"]:
        for v in ch["versions"]:
            if dest.is_relative_to((args.manifest.parent/v["path"]).resolve().parent):
                parser.error("网页应保存在稿件目录之外")
    page=render_book(make_book(spec,args.manifest.parent))
    dest.parent.mkdir(parents=True,exist_ok=True)
    with dest.open("x",encoding="utf-8") as fp:
        fp.write(page)
    print(dest)


if __name__=="__main__":
    main()
