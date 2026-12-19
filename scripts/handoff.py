"""固定离线工作台。仅处理指定清单、已提交的轮次及作者指定的修订文件。"""
import argparse
import hashlib
import json
import os
import re
import shutil
import tempfile
import uuid
from pathlib import Path

from build_workspace import make_book, render_book
from markdown_editor import read_edit_source
from scan_project import IMAGE_EXTS

CONFIG = "工作台配置.json"
INDEX = "版本.json"


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path, obj):
    temp = path.with_name("." + uuid.uuid4().hex + ".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(temp, path)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inside(root, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root) or path == root:
        raise ValueError("路径超出工作台范围")
    return path


def book_for(title, chapter, versions, folder):
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        items = []
        for i, v in enumerate(versions):
            source = inside(folder, v["path"])
            if sha(source) != v["sha256"]:
                raise ValueError("历史文件已改变，请核实 " + source.name)
            dest = work / str(i) / source.name
            dest.parent.mkdir()
            shutil.copyfile(source, dest)
            for asset in v["assets"]:
                image = inside(folder, asset)
                path = inside(dest.parent, image.relative_to(folder / "05_图件" / asset.split("/")[1]))
                path.parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(image, path)
            items.append(dict(label=v["label"], path=str(dest),
                              assets=[a.split("/", 2)[2] for a in v["assets"]]))
        spec = dict(title=title, chapters=[dict(title=chapter, versions=items)])
        group = make_book(spec, work)["chapters"][0]
    for v, entry in zip(versions, group["versions"]):
        entry["data"]["project_id"] = v["id"]
    return group


def version(folder, path, label, assets):
    return dict(id=uuid.uuid4().hex, path=path.relative_to(folder).as_posix(),
                label=label, assets=assets, sha256=sha(path))


def setup(root, manifest):
    spec = read(manifest)
    config = dict(dirname=root.name, id=uuid.uuid4().hex, title=spec["title"], chapters=[])
    book = dict(title=spec["title"], chapters=[], handoff=config)
    root.mkdir(parents=True, exist_ok=False)
    for ch in spec["chapters"]:
        name = re.sub(r"\s+", " ", ch["title"]).strip()
        if not name or re.search(r'[<>:"/\\|?*]', name) or name.endswith("."):
            raise ValueError("请检查章节名称")
        folder = inside(root, name)
        folder.mkdir()
        for sub in ("01_历史版本", "02_当前精修", "03_待修订", "04_AI修订稿", "05_图件"):
            (folder / sub).mkdir()
        versions = []
        for n, item in enumerate(ch["versions"], 1):
            src = (manifest.parent / item["path"]).resolve(strict=True)
            if src.suffix.lower() not in (".docx", ".md"):
                raise ValueError("只支持 Word 或 Markdown")
            dest = folder / "01_历史版本" / f"{n:02d}" / src.name
            dest.parent.mkdir()
            shutil.copyfile(src, dest)
            assets = []
            for rel in item.get("assets", []):
                image = inside(src.parent, rel)
                if image.suffix.lower() not in IMAGE_EXTS:
                    raise ValueError("图片格式无效")
                target = folder / "05_图件" / str(n) / image.relative_to(src.parent)
                target.parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(image, target)
                assets.append(target.relative_to(folder).as_posix())
            versions.append(version(folder, dest, item.get("label") or src.stem, assets))
        group = book_for(spec["title"], name, versions, folder)
        config["chapters"].append(dict(folder=name, seed=versions[-1]["id"]))
        save(folder / INDEX, dict(versions=versions, rounds=[]))
        book["chapters"].append(group)
    if not book["chapters"]:
        raise ValueError("清单没有章节")
    save(root / CONFIG, config)
    page = render_book(book)
    nonce = uuid.uuid4().hex
    policy = f"default-src 'none'; script-src 'nonce-{nonce}'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'"
    page = page.replace('<head>', f'<head><meta http-equiv="Content-Security-Policy" content="{policy}">', 1)
    page = page.replace('  <script>\n', f'  <script nonce="{nonce}">\n', 1)
    (root / "Paper Viewer.html").write_bytes(page.encode("utf-8"))
    print(root / "Paper Viewer.html")


def submitted(root, chapter):
    cfg = read(root / CONFIG)
    for ch in cfg["chapters"]:
        if chapter and chapter != ch["folder"]:
            continue
        folder = inside(root, ch["folder"])
        index = read(folder / INDEX)
        current = index["versions"][-1]
        task = inside(folder, "03_待修订/" + current["id"])
        if not (task / "提交.json").is_file():
            continue
        record = read(task / "提交.json")
        if (record["workspace"] != cfg["id"] or record["id"] != current["id"]
                or record["text"] != sha(inside(task, "精修稿.md"))
                or record["comments"] != sha(inside(task, "待处理批注.json"))):
            raise ValueError("提交内容不完整或已被修改")
        yield cfg, folder, index, task, record


def publish(root, chapter, task_id, source):
    group = list(submitted(root, chapter))
    if len(group) != 1 or group[0][-1]["id"] != task_id:
        raise ValueError("未找到匹配的待修订任务，不能重复发布或错配章节")
    cfg, folder, index, task, record = group[0]
    if source.suffix.lower() != ".md" or not read_edit_source(source).strip():
        raise ValueError("请指定非空 Markdown 修订稿")
    n = len(index["rounds"]) + 1
    dest = inside(folder, "04_AI修订稿/" + task_id)
    dest.mkdir(exist_ok=True)
    new = dest / f"第{n}轮修订稿.md"
    if new.exists() and sha(new) != sha(source):
        raise ValueError("已有同名异稿，拒绝覆盖")
    if not new.exists():
        with new.open("xb") as output:
            output.write(read_edit_source(source))
    versions = index["versions"]
    assets = versions[-1]["assets"]
    versions.extend([version(folder, task / "精修稿.md", f"第{n}轮 · 我的精修", assets),
                     version(folder, new, f"第{n}轮 · Codex 修订", assets)])
    result = book_for(cfg["title"], chapter, versions, folder)["versions"][-2:]
    if not result[-1].get("editor"):
        raise ValueError("无法建立修订稿的编辑定位")
    pair = dest / "对照.json"
    save(pair, result)
    index["rounds"].append(dict(parent=task_id, sha256=sha(pair), count=record["count"]))
    if sha(task / "精修稿.md") != record["text"] or sha(task / "待处理批注.json") != record["comments"] or sha(new) != versions[-1]["sha256"]:
        raise ValueError("发布期间稿件或批注发生变化")
    if read(folder / INDEX)["versions"][-1]["id"] != task_id:
        raise ValueError("任务已更新")
    save(folder / INDEX, index)
    print(new)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=["init", "pending", "publish"])
    p.add_argument("--root", type=Path)
    p.add_argument("--manifest", type=Path)
    p.add_argument("--chapter")
    p.add_argument("--task")
    p.add_argument("--new", type=Path)
    a = p.parse_args()
    if a.root is None and a.action != "init":
        local = Path(__file__).resolve().parent.parent / "active_workspace.txt"
        if local.is_file():
            a.root = Path(local.read_text(encoding="utf-8-sig").strip())
    if a.root is None or not a.root.is_absolute():
        p.error("请指定 --root 的工作台绝对路径")
    root = a.root.resolve()
    if a.action == "init" and a.manifest:
        setup(root, a.manifest.resolve())
    elif a.action == "pending":
        print(json.dumps([dict(chapter=f.name, task=r["id"], directory=str(t), comments=r["count"],
                               output=str(f / "04_AI修订稿" / r["id"] / f"第{len(idx['rounds'])+1}轮修订稿.md"))
                          for _, f, idx, t, r in submitted(root, a.chapter)], ensure_ascii=False, indent=2))
    elif a.action == "publish" and a.chapter and a.task and a.new:
        publish(root, a.chapter, a.task, a.new.resolve())
    else:
        p.error("init 需 --manifest，publish 需 --chapter --task --new")