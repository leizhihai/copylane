# copylane 🚦

一条主文案 → **抖音 / 小红书 / B站 / 视频号** 四个平台的成品版本（各守各的字数与风格规范）→ 每份自动过 **[copylint](https://github.com/leizhihai/copylint) 合规闸门** → 一张可分享的发布检查单。

> 同一条内容，四个平台的标题字数、话题格式、行话风格全不一样，而广告法违规在哪个平台都一样致命。copylane 把「改格式」自动化，把「守红线」检查自动化，人只负责核对语义。

## 一条命令看效果

```bash
npm install && npm run build
node dist/cli.js examples/master.txt -o out/checklist.html
```

```
主文案：这款烟酰胺面霜我空瓶3次了（主体：烟酰胺面霜）

── 抖音 ─ ✓ 通过          ── 小红书 ─ ✓ 通过
  标题 15/30 字             标题带入主体（搜索入口）
  短句化 + 引导语            段首 · 分隔 + 收藏引导
── B站 ─ ✓ 通过            ── 视频号 ─ ✓ 通过
  话题【护肤】【面霜】…      正文压缩至 1 段 / 话题裁到 3 个
```

违规文案（`examples/master-违规.txt`）则每张卡标红：

```
── 抖音 ─ ⛔ 阻断
  阻断 【最佳】 “最佳”属于典型绝对化用语…   依据《广告法》第九条第(三)项
  阻断 【包治】 疗效保证…                    建议：非药品不得出现疗效表述
  警告 【加VX】 站内导流…                   建议：改用平台内组件
```

## 平台差异（都在 `src/platforms.ts`，加平台 = 加一行数据）

| 平台 | 标题上限 | 正文上限 | 话题格式 | 话题数 | 风格 |
|---|---|---|---|---|---|
| 抖音 | 30 字 | 500 字 | `#话题` | 3-5 | 短句化，钩子置顶 |
| 小红书 | 20 字 | 1000 字 | `#话题` | 5-10 | 笔记体，主体入标题 |
| B站 | 40 字 | 1000 字 | `【话题】` | 3-6 | 中性平铺 |
| 视频号 | 16 字 | 300 字 | `#话题` | 2-3 | 单段 + 白话 |

生成器的每处调整都会记进 `notes`，在检查单里展示——**AI 改了什么，人一眼看到**，不会「悄悄帮你除了三段话」。

## 合规闸门

每份成品跑 copylint（见其 [README](https://github.com/leizhihai/copylint)：广告法 / 医疗 / 金融 / 导流 + 零宽/拆字/谐音反规避）：

- 任一平台有 **error** → CLI exit `1`（CI 可直接阻断发布）
- 只有 warning → exit `0`，检查单里列出建议改法
- `--strict`：警告也失败

## CLI

```
copylane <master.txt>               主文案 → 四平台成品 + 闸门
  -o checklist.html                 出发布检查单（HTML，可发同事核对）
  -p douyin,xhs                     只生成指定平台
  --json                            机器可读输出
  --strict                          警告也算失败
```

主文案格式（宽松）：第一行是标题（`# 标题` 或裸短行），其余正文，`#标签` 连写会被自动剥离成话题，`产品：xx` 行供生成器提取主体。

## 作为库

```js
import { parseMasterCopy, generateAll, checkDrafts, renderChecklist, PLATFORMS } from "copylane";

const master = parseMasterCopy(raw);
const drafts = generateAll(master, PLATFORMS);
const report = checkDrafts(drafts);   // report.blocked → true 即不可发
```

## 架构

```
主文案 ─→ parse.ts（标题/正文/话题/主体）
              │
              ├─→ generate.ts × 4 ─→ PlatformDraft{title, body, tags, notes}
              │        （字数截断、风格改写、话题裁剪 —— 只动格式，不动事实）
              │
              └─→ check.ts（copylint per-platform）→ blocked?
                       │
                       └─→ report.ts → 发布检查单 HTML
```

**分工原则**：copylane 只做「格式适配」，事实层的合规一律交 copylint——两个项目各管一层，检查逻辑不会出现两份会漂移的副本。

## 测试

```bash
npm test   # 12 项：解析 / 字数约束 / 平台差异 / 闸门 / HTML 转义 / 平台扩展性
```

## License

MIT
