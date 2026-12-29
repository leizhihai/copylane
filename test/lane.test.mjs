// copylane 测试：解析 / 各平台生成差异 / copylint 闸门 / 检查单
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMasterCopy, visibleLength } from "../dist/parse.js";
import { generateAll, renderDraft } from "../dist/generate.js";
import { checkDrafts } from "../dist/check.js";
import { renderChecklist } from "../dist/report.js";
import { PLATFORMS, getPlatform } from "../dist/platforms.js";

const MASTER = `# 这款烟酰胺面霜我空瓶3次了
换季脸干到起皮，用了它两周，起皮明显少了。
质地不黏，油皮也能用，早晚各一次就够。
产品：烟酰胺面霜
#护肤 #面霜 #换季护肤 #空瓶记 #油皮护肤`;

test("解析：标题/正文/标签/主体", () => {
  const m = parseMasterCopy(MASTER);
  assert.equal(m.title, "这款烟酰胺面霜我空瓶3次了");
  assert.equal(m.subject, "烟酰胺面霜");
  assert.deepEqual(m.tags, ["护肤", "面霜", "换季护肤", "空瓶记", "油皮护肤"]);
  assert.ok(!m.body.includes("产品："), "产品行应被剥离");
  assert.ok(!m.body.includes("#护肤"), "标签应从正文剥离");
});

test("解析：裸短行标题（无 # 前缀）", () => {
  const m = parseMasterCopy("油皮亲测不闷痘\n第二段正文");
  assert.equal(m.title, "油皮亲测不闷痘");
});

test("解析：可见字数（emoji 按 1 算）", () => {
  assert.equal(visibleLength("ab🎉"), 3);
});

test("四平台生成：每个平台标题/正文都在上限内", () => {
  const drafts = generateAll(parseMasterCopy(MASTER), PLATFORMS);
  assert.equal(drafts.length, 4);
  for (const d of drafts) {
    assert.ok(visibleLength(d.title) <= d.platform.titleMax,
      `${d.platform.name} 标题 ${visibleLength(d.title)} > ${d.platform.titleMax}`);
    assert.ok(visibleLength(d.body) <= d.platform.bodyMax,
      `${d.platform.name} 正文 ${visibleLength(d.body)} > ${d.platform.bodyMax}`);
  }
});

test("平台差异：B 站话题用【】，抖音用 #，视频号正文最短", () => {
  const drafts = generateAll(parseMasterCopy(MASTER), PLATFORMS);
  const bili = drafts.find((d) => d.platform.id === "bilibili");
  const douyin = drafts.find((d) => d.platform.id === "douyin");
  const weixin = drafts.find((d) => d.platform.id === "weixin");
  assert.ok(renderDraft(bili).includes("【护肤】"), "B 站应是【话题】格式");
  assert.ok(renderDraft(douyin).includes("#护肤"), "抖音应是 #话题 格式");
  assert.ok(visibleLength(weixin.body) < visibleLength(bili.body), "视频号应最短");
  assert.ok(weixin.notes.some((n) => n.includes("压缩")), "视频号应记录了压缩调整");
});

test("标签超上限：按平台裁剪并记录 notes", () => {
  const master = { title: "t", body: "b", tags: ["a", "b", "c", "d", "e"], subject: "x" };
  const wx = generateAll(master, [getPlatform("weixin")])[0]; // 上限 3
  assert.equal(wx.tags.length, 3);
  assert.ok(wx.notes.some((n) => n.includes("保留前 3 个")));
});

test("超长标题被截断（而非硬裁）", () => {
  const master = { title: "这是一个非常非常长的标题".repeat(6), body: "正文", tags: [], subject: null };
  const wx = generateAll(master, [getPlatform("weixin")])[0]; // 16 字
  assert.ok(visibleLength(wx.title) <= 16);
  assert.ok(wx.title.endsWith("…"));
  assert.ok(wx.notes.some((n) => n.includes("超长")));
});

test("小红书标题带入主体（标题缺主体时才加前缀并记 note）", () => {
  // 主体在标题里 → 不加前缀
  const m1 = parseMasterCopy(MASTER);
  const xhs1 = generateAll(m1, [getPlatform("xhs")])[0];
  assert.ok(xhs1.title.includes("烟酰胺面霜"));
  assert.ok(!xhs1.notes.some((n) => n.includes("主体")), "标题已含主体，不应重复加");

  // 主体不在标题里 → 加前缀 + 记 note
  const m2 = parseMasterCopy(`# 换季脸干急救实测\n用了两周起皮少了。\n产品：烟酰胺面霜\n#护肤`);
  const xhs2 = generateAll(m2, [getPlatform("xhs")])[0];
  assert.ok(xhs2.title.startsWith("烟酰胺面霜"));
  assert.ok(xhs2.notes.some((n) => n.includes("主体")));
});

test("闸门：合规文案 → 全通过", () => {
  const drafts = generateAll(parseMasterCopy(MASTER), PLATFORMS);
  const report = checkDrafts(drafts);
  assert.equal(report.blocked, false);
  for (const [id, c] of report.perPlatform) assert.equal(c.blocked, false, id);
});

test("闸门：违规文案 → error 阻断且带法条", () => {
  const bad = parseMasterCopy("# 最佳美白\n包治百病无副作用，治愈率99%");
  const drafts = generateAll(bad, PLATFORMS);
  const report = checkDrafts(drafts);
  assert.equal(report.blocked, true);
  const d = report.perPlatform.get("douyin");
  assert.ok(d.blocked);
  assert.ok(d.findings.some((f) => f.law.includes("广告法")));
  assert.ok(d.findings.some((f) => f.suggest.length > 0));
});

test("检查单 HTML：四平台卡 + 阻断态 + 复制按钮 + 转义", () => {
  const bad = parseMasterCopy("# <script>最佳</script>\n包治百病");
  const drafts = generateAll(bad, PLATFORMS);
  const report = checkDrafts(drafts);
  const html = renderChecklist(bad, drafts, report);
  assert.equal((html.match(/class="card/g) || []).length, 4);
  assert.ok(html.includes("card blocked"));
  assert.ok(html.includes("存在阻断项"));
  assert.equal((html.match(/data-copy/g) || []).length, 12);
  assert.ok(!html.includes("<script>最佳"), "内容必须被转义");
  assert.ok(html.includes("<script>"));
});

test("平台规范表可扩展：新增平台能跑全流程", () => {
  const custom = { ...getPlatform("douyin"), id: "kuaishou", name: "快手", titleMax: 25 };
  const drafts = generateAll(parseMasterCopy(MASTER), [custom]);
  assert.equal(drafts.length, 1);
  assert.ok(visibleLength(drafts[0].title) <= 25);
  const report = checkDrafts(drafts);
  assert.equal(report.blocked, false);
});
