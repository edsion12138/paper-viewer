# Paper Viewer · 本地论文批注与修订工作台

在浏览器里一边对照两版论文，一边改正文、写批注。把这一轮交给 Codex 后，回到同一页就能逐条核对 **原话、修改理由和新稿位置**。

[下载完整工作台（ZIP）](https://github.com/edsion12138/paper-viewer/archive/refs/heads/main.zip) · [下载单页演示（HTML）](https://github.com/edsion12138/paper-viewer/releases/download/v2.3.0/demo.html) · [安装](#安装与启动) · [导入自己的论文](#换成自己的论文) · [给 Codex 的指令](#让-codex-逐条回应) · [常见问题](#常见问题)

![左右对照中，左边是作者的批注、回应和原文，右边高亮了新补充的签到率定义](docs/images/reply.png)

*图中左栏保留作者提交时的精修稿，右栏显示 Codex 修订稿。点「查看修改位置」可跳到新稿第 5 行。本文截图来自实际工作台，使用虚构的图书馆预约研究，下载包中另有一份练习稿。*

## 先选一种用法

| 你的目标 | 从哪里开始 | 怎么交给 Codex |
| --- | --- | --- |
| 先试试批注、对照两版稿件 | 下载 `demo.html`，用桌面浏览器打开，无需 Python | 手动「导出给 AI」，收到新稿后「导入修订包」 |
| 分章节反复改稿，每条意见都要看到回应 | 下载完整 ZIP，按下文创建**目录工作台** | 点「提交本轮修订」，再到 Codex 发指令。发布后工作台读取新稿和逐条回应 |
| 整理多个文件夹里的 Word 历史稿 | 使用[项目扫描](#项目扫描与其他用法) | 先确认版本关系，再选择要审阅的稿件 |

**想用截图里的「上轮批注」和「查看修改位置」，请选第二种。** 工作台在本机读写文件，无需把论文上传到 GitHub。网页不会自行启动 Codex。

## 主要功能

| 写作任务 | 在工作台中怎么做 |
| --- | --- |
| 比较两版论文 | 在「正文」「修订痕迹」「左右对照」间切换。点「仅看变化」集中核查增删，左侧「版本」可回看历史稿 |
| 边读边改 | 在标有「当前 · 可编辑」的 Markdown 栏修改标题、拆分或合并段落、调整普通表格。Word 可作为历史对照稿 |
| 把问题落到原文 | 选中一句、跨段文字、标题或整节写批注。前后矛盾的两处文字可用「关联选句」放进同一条意见 |
| 检查数据与图件 | 按住 Shift 点击表格单元格写批注。在「图件演进」对照图片，框选需要调整的区域 |
| 核对脚注 | 在正文或表格里点「插入脚注」，填写出处和页码。点注号可修改或删除，编号随首次引用顺序更新 |
| 验收修订 | 按「上一条」「下一条」核对回应，在原句和改后位置之间跳转。保留每轮精修快照与新稿，便于后续追溯 |

## 安装与启动

准备桌面版 Chrome 或 Edge、Python 3.10 或更高版本。目录工作台使用 Python 标准库，无需运行服务器或安装额外的 Python 包。使用 Codex 时，请让它能读取工具目录，并能读写本次指定的工作台目录。

1. [下载完整 ZIP](https://github.com/edsion12138/paper-viewer/archive/refs/heads/main.zip)，解压后进入包含 `SKILL.md`、`demo.json` 和 `scripts` 的文件夹。下文称它为**工具目录**。
2. 在这里打开终端，选一组命令运行。它会在用户主目录下创建 **PaperViewerDemo**，这是存放稿件、批注和版本的**工作台目录**。
3. 记下终端显示的两个路径，稍后告诉 Codex。使用真实论文时，将工作台建在工具目录之外，方便单独备份和更新。

**Windows · PowerShell**

```powershell
$work = Join-Path $HOME "PaperViewerDemo"
Get-Location
Write-Output $work
python -B -X utf8 scripts/handoff.py init --manifest demo.json --root "$work"
Invoke-Item -LiteralPath (Join-Path $work "Paper Viewer.html")
```

**macOS / Linux**

```bash
work="$HOME/PaperViewerDemo"
pwd
echo "$work"
python3 -B -X utf8 scripts/handoff.py init --manifest demo.json --root "$work"
```

用 Chrome 或 Edge 打开 `PaperViewerDemo/Paper Viewer.html`。点 **「连接工作台目录」**，选择包含该网页和 `工作台配置.json` 的 **PaperViewerDemo 文件夹本身**，允许读写。看到「已存本机」就可以开始。

`init` 只在第一次运行，目标目录须尚未创建。下次直接打开原来的 `Paper Viewer.html`，按需重新授权。

## 换成自己的论文

先把要用的文稿放在自己的论文目录。最简单的例子只有两个文件，`章节清单.json` 和 `绪论.md`。将以下内容保存为 UTF-8 编码的 `章节清单.json`。

```json
{
  "title": "我的毕业论文",
  "chapters": [
    {
      "title": "第一章 绪论",
      "versions": [
        {"label": "当前稿", "path": "绪论.md"}
      ]
    }
  ]
}
```

在**工具目录**运行下列命令，将两个路径换成自己的。macOS 和 Linux 用户将 `python` 换成 `python3`，并填写本机路径。

```powershell
python -B -X utf8 scripts/handoff.py init --manifest "D:/研究/论文/章节清单.json" --root "D:/研究/论文工作台"
```

打开新目录里的 `Paper Viewer.html` 并连接这个目录。初次导入会复制清单指定的稿件，后续修订在工作台中另存，原文件保持不变。

<details>
<summary>多章、Word 旧稿和配图怎么写进清单？</summary>

```json
{
  "title": "校园空间使用研究",
  "chapters": [
    {
      "title": "第一章 绪论",
      "versions": [
        {"label": "初稿", "path": "第一章/初稿.docx"},
        {"label": "精修稿", "path": "第一章/精修稿.md"}
      ]
    },
    {
      "title": "第二章 座位预约",
      "versions": [
        {"label": "当前稿", "path": "第二章/座位预约.md", "assets": ["插图/签到率.png"]}
      ]
    }
  ]
}
```

- `path` 相对于清单。每章的 `versions` 从旧到新排列，**最后一份用 Markdown**，才能直接精修并提交。只有一份稿件也能开始。
- `assets` 相对于该版文稿。上例的图片位于 `第二章/插图/签到率.png`，正文中单独一行写 `![各时段签到率](插图/签到率.png)`。
- 如手头只有 Word，可先保留 `.docx` 作为对照稿，另存或转换一份 Markdown 并核对表格、脚注、公式。工作台不会直接改写原 Word 的版式或修订标记。

</details>

## 第一轮批注怎么写

### 1. 先改能确定的文字，再标出需要讨论的句子

在左侧选章，用「正文」阅读或用「左右对照」核查上次改动。直接在可编辑栏改好错字，再选中一句话，点「批注选句」或按 `Ctrl+Alt+M`。写好后点 **「保存批注」** 或按 `Ctrl+Enter`。

![右栏选中关于提醒效果的句子，侧栏正在填写第二条批注，第一条已保存](docs/images/annotate.png)

截图中的两条意见给出了不同的修改依据。

| 选中的原文 | 作者批注 |
| --- | --- |
| 每条预约记录只计一次。 | 请说明签到率的分子和分母。这里统计预约记录，不要写成独立读者人数。 |
| 延长预约提醒时间可以提高学生的到馆率。 | 表中只有上午和下午的记录。请算出签到率相差多少个百分点，把提醒措施的效果留到后续研究。 |

第一条说明统计单位，第二条限定结论能写到哪一步。遇到文献问题，也可以写明“按第 3 节的定义核对，查不到原文页码就标为待确认”。

### 2. 把本轮交给 Codex

先在「批注管理」核对条数，尤其检查最后一条是否保存。等页面显示「已存本机」，点右上角 **「提交本轮修订」** 并确认。本轮精修稿和已保存的批注会组成一份固定快照，当前轮次进入只读状态。

![提交后工作台显示已提交、等待 Codex，保留本轮稿件供对照](docs/images/submit.png)

| 操作 | 发生了什么 |
| --- | --- |
| 保存批注 | 将一条意见加入当前稿，仍可继续编辑 |
| 提交本轮修订 | 将本章的精修稿和正式批注保存到本机待办目录 |
| 在 Codex 发送指令 | 授权 Codex 处理指定章节，另存新稿并逐条回应 |

出现「已提交 · 等待 Codex」后，**还需要去 Codex 发一次指令**。无需手动复制每条批注，也不用把整个工作台打包上传。

## 让 Codex 逐条回应

### 第一次使用，复制这段指令

在能访问本地文件的 Codex 会话里，把下面的两个路径换成刚才记下的**绝对路径**。练习稿的章名为「第一章 示例研究」，处理自己的论文时请改成工作台显示的章名。

```text
工具目录为 D:/工具/paper-viewer-main
工作台目录为 D:/研究/PaperViewerDemo
本轮只处理「第一章 示例研究」。

请先读工具目录下的 SKILL.md 中“逐条回应”和 LEDGER_SPEC.md。
用 scripts/handoff.py pending 指定上述 --root，找到本章已经提交的任务。
只按本轮精修快照、待处理批注及获准使用的材料修订，不读取私人草稿，不改其他章。
保留我的手改、表格、脚注、图件路径和未涉及的段落。不能核实的数据和出处请标为待确认。

在 pending 指定的 output 另存新稿。每条批注都写明改了什么、为什么、改在哪里。
部分落实、未采纳或待确认的，说明原因及剩余问题。按规范追加 revision 和 comment_result。
只用 scripts/发布修订.py 发布本轮，带上 --root 和待办返回的 chapter、task、output。
发布后复查 pending，核对批注编号、回应条数和新稿定位，告诉我还需要决定哪些问题。
```

如果 Codex 已经识别 `paper-viewer` 技能，并且当前会话已明确两个目录，下一轮可以简写。

> 用 paper-viewer 处理「第一章 示例研究」刚提交的批注。保留我的手改，逐条说明改动和依据，按逐条回应流程发布，再核对本轮是否还有遗漏。

只想先看方案时，改用下面的指令。

> 只读取「第一章 示例研究」本轮已提交的快照和批注。按批注编号列出原句、建议改法、理由和需要我决定的问题。先不写文件，不发布。

### 回到工作台逐条核对

页面处于「自动检查新稿」时，发布成功后会载入新一轮对照。关过网页就重新打开原入口并连接同一个目录。

1. 在「左右对照」查看左侧「我的精修」和右侧「Codex 修订」。左侧保留的是**你提交时的文字**，包括提交前亲手做的修改。
2. 点「上轮批注」，用「上一条」「下一条」逐项检查。点「定位原文」看意见针对什么，点「查看修改位置」看新稿如何处理。
3. 对照图表或原始材料检查回应。仍需调整的内容可以在右栏直接精修，或写成新批注，保存后再提交下一轮。

![第二条意见的回应和修改位置。旧稿推断了提醒效果，新稿按表中两组数据报告相差15个百分点](docs/images/compare.png)

**如何判断这条意见落实了？** 表中上午 120 次预约、108 次签到，签到率为 90%。下午 100 次预约、75 次签到，签到率为 75%。新稿第 9 行报告两者相差 **15 个百分点**。表中没有不同提醒时间的对照数据，作者还能从左栏看到删去效果判断的理由。

| 回应状态 | 核对重点 |
| --- | --- |
| 已落实 | 对照新句和证据，确认原问题得到解决 |
| 部分落实 | 看清改了哪部分、还缺哪项材料 |
| 未采纳 | 检查保留原文的理由，决定是否换一个改法 |
| 待确认 | 补充版本、出处、数据口径或作者判断，交给下一轮处理 |

<details>
<summary>需要检查 Codex 执行过程？展开查看命令和回应文件</summary>

在工具目录运行以下命令。`--root` 始终指向含 `工作台配置.json` 的工作台目录。查询结果为 `[]` 表示整个工作台当前没有已提交的待办。

```sh
python -B -X utf8 scripts/handoff.py pending --root "<工作台绝对路径>"
```

- `directory` 指向本轮 `03_待修订` 下的快照，含 `精修稿.md` 和 `待处理批注.json`。核对批注编号、原文摘录及所在章节。`02_当前精修` 留给作者继续工作。
- `output` 指定本轮新稿路径。创建所需父目录，另存 UTF-8 Markdown。保留历史稿和提交快照。
- 按 [LEDGER_SPEC.md](LEDGER_SPEC.md) 在工作台的 `outputs/revision_ledger.jsonl` 末尾为每条意见追加 `revision` 和 `comment_result`。两条记录使用相同的 `comment_id` 和 `to_version`，`ref_revision_id` 指向对应的 `revision.event_id`。
- `revision.file` 用新稿相对工作台根目录的路径。`section` 写修订位置，`anchor.quote` 摘取可在新稿唯一定位的单行文字，重复时补从 1 开始的 `anchor.line`。删去或迁移的文字定位到承接段，未改动的定位到保留的原句。
- `comment_result.why` 写清具体理由。`resolution` 填 `applied`、`partial`、`rejected` 或 `needs_confirm`，可用 `basis`、`note` 补充依据与未决问题。

把下面的占位符替换成本次查询结果，`--new` 使用 `output` 的值。**逐条回应只运行一次这个发布入口**，它会校验回应与定位，生成 `批注回应.json` 并调用底层发布函数。不要另外运行 `handoff.py publish` 或手改 `版本.json`。

```sh
python -B -X utf8 scripts/发布修订.py --root "<工作台绝对路径>" --chapter "<chapter>" --task "<task>" --new "<output>"
python -B -X utf8 scripts/handoff.py pending --root "<工作台绝对路径>"
```

确认该 `task` 已离开待办，再将 `批注回应.json` 的 `items` 与本轮批注编号逐一对应。其他章节仍有待办时，列表会继续显示那些任务。

</details>

## 单页演示与手动交接

下载 [demo.html](https://github.com/edsion12138/paper-viewer/releases/download/v2.3.0/demo.html) 后在本地打开。无需创建目录，适合试用或与无法访问本机工作台的写作助手交换文件。

1. 点「＋ 导入」新建章节或追加版本。可选择 UTF-8 Markdown（4 MiB 以内）或未加密的 DOCX（48 MB 以内）。插图与 Markdown 一起选入。
2. 保存最后一条批注，点「导出给 AI」。将下载的 ZIP 交给 Codex，告诉它只处理包内正式批注。只想带走文字时选「导出修订稿」。
3. 要求 Codex 返回一份 ZIP，内含一份修订后的 Markdown 和按相对路径放置的配图。可附文件名以「批注处理说明.md」结尾的说明。使用 UTF-8 文件名，压缩包不超过 48 MB。
4. 回到目标章节点「导入修订包」，核对新稿和上次精修稿。若要在页面内直接查看每条回应和对应位置，使用前述目录工作台。

单页的编辑进度随浏览器保存。用「本地备份」保存 `.pv.json`，换机时保留原 HTML 和备份文件，在同一初始工作台点「从备份恢复」。导出给助手时选本轮修订包，完整备份留给自己。

## 常见问题

**找不到「提交本轮修订」？** 检查打开的是目录中的 `Paper Viewer.html` 还是单页 `demo.html`。确认已连接目录、当前稿为 Markdown，并切回当前版本的默认对照。历史回看和 Word 稿仅供审阅。

**Codex 查不到刚才的批注？** 先确认页面显示「已提交 · 等待 Codex」。再核对 `--root` 指向哪个目录，章名是否和页面一致。保存到浏览器的草稿不会进入本轮待办。

**新稿已经生成，为什么没有回应？** 先检查该任务是否仍在 `pending` 中。若仍在，检查是否漏写回应、定位文字是否重复，以及是否运行了逐条回应发布脚本。若已发布，重新连接原工作台并检查对应轮次和 `批注回应.json`，不要重复发布同一任务。

**怎样防止丢失修改？** 同一工作台只开一个编辑标签页。目录模式等到「已存本机」后备份整个工作台目录，保留历史版本、批注快照和回应。单页模式定期导出本地备份。

**常用快捷键有哪些？** `Ctrl+Alt+M` 新建批注，`Ctrl+Enter` 保存，`Ctrl+Alt+F` 插入脚注，`Ctrl+Z` 撤销，`Ctrl+Y` 重做。审阅时用 `J` / `K` 在改动间移动，`R` 标为已读，`B` 留待稍后查看。

## 项目扫描与其他用法

<details>
<summary>查找分散的 Word 版本、生成单页、开启实时审阅或制作分享版</summary>

在工具目录选择一条命令运行。以下命令使用仓库自带的虚构项目。换成自己的项目时，将生成文件放在稿件目录之外。

```sh
python -B -X utf8 scripts/build_workspace.py --manifest demo.json --out demo.html
python -B -X utf8 scripts/scan_project.py --root fixtures/synthetic-paper --out review.html --open
python -B -X utf8 scripts/scan_project.py --root fixtures/synthetic-paper --serve --open
python -B -X utf8 scripts/scan_project.py --root fixtures/synthetic-paper --share --out share.html
```

- `build_workspace.py` 按清单生成单页。`scan_project.py` 可在项目内识别 Markdown、Word 和多文件 LaTeX，并提供版本、图件和文献审阅。对改过文件名的 Word，可在「历代脉络」查看候选关联和重复副本，按「任选两版」对照。详见 [Word 版本识别说明](WORD_DISCOVERY.md)。
- `--serve` 为实时审阅模式。使用启动时给出的地址和收件箱路径运行下方命令，即可查看当前稿最近两条待办。此命令只读取批注。目录工作台仍使用 `handoff.py pending`。
- `--share` 隐藏本机路径，分享页仍包含论文内容，发送前请检查稿件和图件。

```sh
python -B -X utf8 scripts/read_comments.py --viewer "<LIVE_URL>" --root "<项目目录>" --inbox "<INBOX_PATH>" --latest 2
```

</details>

[工作台调用说明](SKILL.md) · [逐条回应记录规范](LEDGER_SPEC.md) · [章节清单示例](demo.json) · [内置虚构样稿](fixtures/synthetic-paper/)
