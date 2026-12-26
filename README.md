# 实验孔板 | Lab Wellplate

Plan and record 6, 12, 24, 48 and 96-well plates in Obsidian notes. The interface is in Simplified Chinese. Matching labels share a color within a plate. The cut corner marks A1.

## 快速上手

1. 在笔记的空白行右键选择「插入孔板」，或在命令面板搜索「插入 6 孔板」等命令。
2. 点击单孔或拖选矩形区域。按住 Cmd 或 Ctrl 加选，按住 Shift 连选。点击行号、列号或「全选」批量选择。
3. 输入内容后点击「填写所选」，也可按 Cmd 或 Ctrl 加 Enter。Tab 跳至下一孔。
4. 从电子表格复制矩形区域，选中起始孔后粘贴。空白单元格会清空对应孔位，超出范围则整次粘贴取消。
5. 点击「保存孔板」。在实时预览或阅读视图点击「编辑孔板」可继续修改。源码模式下将光标放在孔板代码块内，执行「编辑当前孔板」。

## Quick start

Right-click a blank line and choose 插入孔板 (Insert plate), or search the command palette for 孔板. Choose a size. Click a well, drag a rectangle, or select a row or column by its header. Enter a label and click 填写所选 (Fill selection). Paste tab-separated cells from a spreadsheet starting at a single selected well. Blank cells overwrite existing labels. Click 保存孔板 (Save plate), then 编辑孔板 (Edit plate) to revise it.

Try this six-well example in a blank note.

```wellplate
{"v":1,"n":6,"title":"Plate 01","cells":["A","A","B","B","C","C"]}
```

## Data and installation

Plate data lives in a fenced `wellplate` JSON block in the note. Without the plugin, the JSON remains readable. This plugin makes no network requests, sends no telemetry and requires no AI services. Your own sync or sharing settings apply to the note.

For manual installation, download `main.js`, `manifest.json` and `styles.css` from the same release into `.obsidian/plugins/lab-wellplate/` inside the vault. Reload Obsidian and enable Lab Wellplate in Community plugins. The JavaScript file is the source and runs directly without a build step. Tested on macOS. Mobile behavior is unverified.

## Credits

Moqi Gui & ChatGPT. Designed and maintained by Moqi Gui with AI-assisted implementation by ChatGPT.

MIT license. See [LICENSE](./LICENSE).
