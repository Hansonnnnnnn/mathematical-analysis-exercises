# Mathematical Analysis

双击 Analysis-Complete.html 就能离线练题。网站是一个独立文件，无需解压其他资源。题目和公式都保存在本地，不需要登录。建议用最新版 Chrome、Edge、Firefox 或 Safari 打开。手机上特别长的公式可左右滑动。

## 练习和进度

从七个主题中的任意一栏进入 Practice，或从首页在全部题目中抽题。输入题数、最低星级和最高星级。默认排除已掌握的题目，同一组内不重复。Starred 用于收藏，Unresolved 表示还有疑问，Mastered 表示已经掌握。收藏可以与后两者之一并存。

进度保存在浏览器里。沿用原路径时通常能直接读取。换文件、浏览器或设备前，在旧页面的 My Problems 里点 Export Data，在新页面同一位置点 Import Data 并确认合并。保留旧文件和备份，直到确认标记无误。

## 收录范围

共 13,548 道题，保留旧编号 1 至 13,367，原有 4,029 题继续收录，本次完成余下的 9,338 题，另加 181 道。每题有一个主分类、1 至 7 星的编辑评级、英文题面、书目、章节和书内编号。评级按已学过相应知识的学生估计，考虑最难的必要步骤。相同题意在原书有不同编号时分别收录。小问通常随主问题保存。Pólya 与 Szegő 另有单独排印的 119a，已从第 119 题单列。Courant 的 Set 数字是该习题组在所用 PDF 中的起始页序，用于区分章内重复编号。另有 7 道 Courant 在正文中明确要求完成的练习没有印刷题号，用 Unnumbered 和 PDF 页序标注。

为让题目离开教材也能独立阅读，题面补入了定义、前提和必要的图形信息。部分题目经过改写，个别印刷错误有修订。题面不承诺逐字还原。Counterexamples in Analysis 中的反例按构造题表述。原练习有时会给出待证结论或提示。题库未另设解答。

21 份资料中有 20 份含习题。Pólya 与 Szegő 第一卷缺印刷页 146，第 III 部分第 5 章的 207 至 216 题按书后同编号解答重建，对应网站 #13533–#13542，在题页标明依据，无法确认每个小问的原始措辞及完整性。第二卷仅有六页前置内容，无法计入习题。Kaczor 与 Nowak 第一卷的文件封面署名 A. D. Godase，题库保留暂定归属。已核对现有编号段和所提供的资料，无法据此证明所有原版书籍没有其他未识别习题。

## 数据与维护

- Analysis-Complete.jsonl 是网站的可编辑题库，每行一条记录。statement 用美元符号分隔行内和独立公式。book 取 data/books.txt 中从 0 开始的序号。spans 是原始资料定位信息，每段依次为 PDF 页序、上边、下边以及可选的左边和右边。边界按比例记录，页序从 1 开始。重建题指向解答页。
- Analysis-Complete.sqlite 是相同题库的 SQLite 快照。exercises 视图可直接读取题面与书目，latex 列包含带公式的完整题文。
- coverage-Complete.csv 按教材统计题数、主题和难度。additions.csv 记录本次新增编号。editorial-notes.csv 记录校订依据与部分题面处理。source-runs.csv 记录按题号连续性核查的范围。complete-ids.json 保存来源与网站 ID 的对应关系。
- 以后的新增题应追加编号，保留已发放的编号。源码在 tools 内。使用 Python 3.10 以上、Node.js 和已安装的 KaTeX，在解压目录运行 python tools/rebuild.py，结果为 cache/rebuilt-complete.html。重建不需要教材 PDF 或网络。其他数据表是本次导出的静态快照，后续修改题文时应同步更新。
- 验证记录包括全库公式转换、每一题在 1120 和 390 像素宽度下的 Chromium 页面检查，以及七种宽度的界面抽检。浏览器验证代码使用 Playwright 和 Chrome，可用 EDGE 环境变量指定浏览器可执行路径。连续性检查涵盖同组已有首尾号之间的整数序号，Pólya 与 Szegő 的插题另计入总数。自动检查不能证明每道题的数学内容无误。

仅供私人本地使用。未发布到公网。下列授权说明仅覆盖对应作品。

## English notes

Practice
Open the HTML file in a current browser with JavaScript and native MathML support. No account or server is needed. Data stays in the browser. The archive cannot guarantee shared storage across local files, private browsing sessions, browser profiles or devices. Export Data from My Problems before moving files or clearing browser data. Import Data merges saved stars, applies imported learning states and restores a compatible practice session. The export contains only permanent IDs, mark flags and practice state.

Use Practice on any of the seven topics. Set a count and choose the inclusive star range. The set samples without replacement and respects the chosen filters. If too few problems match, all eligible results are used. Mastered is excluded by default. Starred is independent, Unresolved and Mastered are mutually exclusive. Resume practice returns to the last open problem. Starting a new practice set replaces the previous set. Finish shows a summary and closes the current set.

Rating policy
Assume familiarity with the topic. For multipart problems, the hardest required idea matters more than a count of steps. A rating is an editorial estimate of mathematical difficulty, not learner performance data. One star means a direct definition or immediate calculation. Two means a standard application. Three means a routine proof or calculation. Four means a connected argument or a key observation. Five means an original construction or subtle idea. Six means multiple demanding ideas. Seven is reserved for exceptional depth.

Attribution
Jiri Lebl, Basic Analysis I and II, v6.3 (2026). Copyright 2009–2026 and 2012–2026 Jiří Lebl.
https://github.com/jirilebl/ra
Adapted and edited for standalone use, notation and context. These adaptations are licensed under CC BY-SA 4.0.
https://creativecommons.org/licenses/by-sa/4.0/
The other source materials retain their respective rights. This private package makes no blanket licensing claim. No public deployment is included.
