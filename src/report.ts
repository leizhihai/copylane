import type { MasterCopy } from "./parse.js";
import type { PlatformDraft } from "./generate.js";
import type { CheckReport } from "./check.js";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 单页「发布检查单」HTML：四平台成品 + 每平台的合规状态 + 调整说明，可直接打开核对 */
export function renderChecklist(
  master: MasterCopy,
  drafts: PlatformDraft[],
  report: CheckReport,
): string {
  const generated = new Date().toLocaleString("zh-CN");
  const anyBlocked = report.blocked;

  const cards = drafts
    .map((d) => {
      const chk = report.perPlatform.get(d.platform.id);
      const status = !chk
        ? `<span class="st unknown">未检查</span>`
        : chk.blocked
          ? `<span class="st bad">阻断 · ${chk.findings.filter((f) => f.severity === "error").length} 个错误</span>`
          : chk.findings.length
            ? `<span class="st warn">可发 · ${chk.findings.length} 处警告</span>`
            : `<span class="st ok">通过</span>`;

      const tagsLine = d.tags.length
        ? `<div class="tags">${d.tags.map((t) => `<span>#${esc(t)}</span>`).join("")}</div>`
        : `<div class="tags none">无话题</div>`;

      const notes = d.notes.length
        ? `<ul class="notes">${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
        : "";

      const issues = chk && chk.findings.length
        ? `<div class="issues">${chk.findings
            .map(
              (f) =>
                `<div class="issue ${f.severity}"><b>${f.severity === "error" ? "阻断" : "警告"}</b> 【${esc(f.keyword)}】${esc(f.why)}<br><span class="fix">建议：${esc(f.suggest)}</span></div>`,
            )
            .join("")}</div>`
        : "";

      return `<section class="card ${chk?.blocked ? "blocked" : ""}">
  <header><h2>${esc(d.platform.name)}</h2>${status}</header>
  <div class="field"><label>标题（${[...d.title].length}/${d.platform.titleMax} 字）</label><div class="value">${esc(d.title)}</div></div>
  <div class="field"><label>正文（${[...d.body.replace(/\s+/g, " ")].length}/${d.platform.bodyMax} 字）</label><pre class="value">${esc(d.body)}</pre></div>
  <div class="field"><label>话题（建议 ${d.platform.tagCount[0]}-${d.platform.tagCount[1]} 个）</label>${tagsLine}</div>
  ${notes ? `<div class="field"><label>生成器调整</label>${notes}</div>` : ""}
  ${issues}
  <button class="copy" data-copy="title">复制标题</button>
  <button class="copy" data-copy="body">复制正文</button>
  <button class="copy" data-copy="tags">复制话题</button>
</section>`;
    })
    .join("\n");

  const blockedCount = drafts.filter((d) => report.perPlatform.get(d.platform.id)?.blocked).length;
  const warnCount = drafts.filter((d) => {
    const c = report.perPlatform.get(d.platform.id);
    return c && !c.blocked && c.findings.length > 0;
  }).length;
  const passCount = drafts.length - blockedCount - warnCount;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>copylane 发布检查单</title>
<style>
  * { box-sizing:border-box; }
  body { margin:0; font:15px/1.7 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif; color:#111827; background:#f8fafc; }
  .wrap { max-width:1200px; margin:0 auto; padding:28px 18px 64px; }
  h1 { font-size:21px; margin:0 0 4px; }
  .meta { color:#6b7280; font-size:13px; margin-bottom:16px; }
  .summary { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:18px; }
  .sum { background:#fff; border:1px solid #e5e7eb; border-radius:10px; padding:12px 18px; min-width:110px; }
  .sum b { display:block; font-size:24px; }
  .sum.ok b { color:#059669; } .sum.warn b { color:#d97706; } .sum.bad b { color:#dc2626; }
  .gate { padding:12px 16px; border-radius:10px; margin-bottom:18px; font-weight:600; }
  .gate.no { background:#ecfdf5; color:#047857; border:1px solid #6ee7b7; }
  .gate.yes { background:#fef2f2; color:#b91c1c; border:1px solid #fca5a5; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(340px,1fr)); gap:16px; }
  .card { background:#fff; border:1px solid #e5e7eb; border-radius:12px; padding:16px; }
  .card.blocked { border-color:#fca5a5; background:#fffbfb; }
  .card header { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
  .card h2 { font-size:17px; margin:0; }
  .st { font-size:12px; padding:3px 10px; border-radius:999px; white-space:nowrap; }
  .st.ok { background:#d1fae5; color:#065f46; }
  .st.warn { background:#fef3c7; color:#92400e; }
  .st.bad { background:#fee2e2; color:#991b1b; }
  .st.unknown { background:#f3f4f6; color:#6b7280; }
  .field { margin:10px 0; }
  .field label { display:block; font-size:11.5px; color:#6b7280; text-transform:uppercase; letter-spacing:.04em; margin-bottom:3px; }
  .value { font-size:14.5px; margin:0; white-space:pre-wrap; word-break:break-word; }
  pre.value { font-family:inherit; background:#f9fafb; border-radius:8px; padding:8px 10px; }
  .tags { display:flex; flex-wrap:wrap; gap:6px; }
  .tags span { background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; font-size:12.5px; padding:2px 8px; border-radius:999px; }
  .tags.none { color:#9ca3af; font-size:13px; }
  .notes { margin:4px 0 0; padding-left:18px; font-size:12.5px; color:#92400e; }
  .issues { margin-top:8px; }
  .issue { background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; padding:7px 10px; font-size:13px; margin-top:6px; }
  .issue.error { background:#fef2f2; border-color:#fecaca; }
  .issue b { font-size:11.5px; color:#c2410c; margin-right:6px; }
  .issue.error b { color:#b91c1c; }
  .fix { color:#0369a1; font-size:12.5px; }
  .copy { margin:10px 6px 0 0; font-size:12.5px; padding:5px 12px; border:1px solid #d1d5db; background:#fff; border-radius:7px; cursor:pointer; }
  .copy:hover { background:#f3f4f6; }
  footer { color:#9ca3af; font-size:12px; margin-top:26px; }
  .raw { margin-top:22px; }
  .raw summary { cursor:pointer; color:#6b7280; font-size:13px; }
  .raw pre { background:#0f172a; color:#e2e8f0; padding:14px; border-radius:10px; overflow:auto; font-size:13px; line-height:1.6; }
</style>
</head>
<body>
<div class="wrap">
  <h1>🚦 copylane 发布检查单</h1>
  <div class="meta">生成于 ${generated} · 主文案「${esc(master.title)}」× ${drafts.length} 个平台 · 合规闸门 copylint</div>

  <div class="summary">
    <div class="sum ok"><b>${passCount}</b>干净通过</div>
    <div class="sum warn"><b>${warnCount}</b>警告可发</div>
    <div class="sum bad"><b>${blockedCount}</b>阻断</div>
  </div>

  <div class="gate ${anyBlocked ? "yes" : "no"}">
    ${anyBlocked
      ? "⛔ 存在阻断项：上方标红平台的 error 级违规会触发平台审核/限流，修完再发。"
      : "✅ 全部平台通过合规闸门，可以发布（警告项建议顺手改，不改也通常能过审）。"}
  </div>

  <div class="grid">
${cards}
  </div>

  <details class="raw"><summary>查看各平台可直接粘贴的纯文本</summary>
<pre>${esc(
    drafts
      .map(
        (d) =>
          `===== ${d.platform.name} =====\n【标题】${d.title}\n【正文】${d.body}\n【话题】${d.tags.map((t) => "#" + t).join(" ")}`,
      )
      .join("\n\n"),
  )}</pre>
  </details>

  <footer>copylane · 规范数据见 src/platforms.ts，可自行增删平台 · 检查依据 copylint（公开法条与平台规则整理），不构成法律意见</footer>
</div>
<script>
document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".copy");
  if (!btn) return;
  const card = btn.closest(".card");
  const kind = btn.dataset.copy;
  let text = "";
  if (kind === "title") text = card.querySelector(".field .value")?.innerText ?? "";
  else if (kind === "body") text = card.querySelector("pre.value")?.innerText ?? "";
  else text = [...card.querySelectorAll(".tags span")].map((s) => s.innerText).join(" ");
  await navigator.clipboard.writeText(text);
  const old = btn.textContent;
  btn.textContent = "已复制 ✓";
  setTimeout(() => (btn.textContent = old), 1200);
});
</script>
</body>
</html>`;
}
