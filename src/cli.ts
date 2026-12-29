#!/usr/bin/env node
/**
 * copylane —— 多平台发布流水线
 *
 *   copylane <master.txt>                 四平台成品 + 合规闸门，打印到终端
 *   copylane <master.txt> -o checklist.html   出检查单（发给同事核对）
 *   copylane <master.txt> --platform douyin   只出指定平台
 *   cat master.txt | copylane -            从管道读
 *
 * 退出码：0=全部通过（可有警告）  1=有平台被 copylint 阻断  2=用法/读取错误
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { parseMasterCopy } from "./parse.js";
import { generateAll, renderDraft } from "./generate.js";
import { checkDrafts } from "./check.js";
import { renderChecklist } from "./report.js";
import { PLATFORMS, getPlatform } from "./platforms.js";

const HELP = `copylane — 一条主文案 → 抖音/小红书/B站/视频号各平台版本 → copylint 合规闸门

用法:
  copylane <master.txt>            主文案文件（或 - 读 stdin）
  copylane --text "…"              直接传字符串
  copylane -o out.html             输出发布检查单 HTML
  copylane --platform douyin,xhs   只生成指定平台
  copylane --json                  JSON 输出（机器可读）
  copylane --strict                警告也算失败

主文案格式（宽松）:
  第一行当标题（# 标题 或 裸短行），其余是正文，#话题#连写在文末

退出码: 0=通过  1=有阻断  2=用法错误`;

interface Args {
  files: string[];
  text?: string;
  out?: string;
  platforms?: string[];
  json?: boolean;
  strict?: boolean;
  help?: boolean;
}

function parseArgs(argv: string[]): Args {
  const a: Args = { files: [] };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === "--text") a.text = argv[++i];
    else if (x === "-o" || x === "--report") a.out = argv[++i];
    else if (x === "--platform" || x === "-p") a.platforms = argv[++i]?.split(",").map((s) => s.trim());
    else if (x === "--json") a.json = true;
    else if (x === "--strict") a.strict = true;
    else if (x === "-h" || x === "--help") a.help = true;
    else if (x.startsWith("--")) {
      console.error(`未知参数: ${x}`);
      process.exit(2);
    } else a.files.push(x);
  }
  return a;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function color(code: string, s: string): string {
  return process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || (args.files.length === 0 && args.text === undefined)) {
    console.log(HELP);
    process.exit(args.help ? 0 : 2);
  }

  // 读主文案
  let raw: string;
  if (args.text !== undefined) raw = args.text;
  else if (args.files.length === 1 && args.files[0] === "-") raw = await readStdin();
  else {
    try {
      raw = args.files.map((f) => fs.readFileSync(f, "utf8")).join("\n");
    } catch (e) {
      console.error(`读取失败: ${(e as Error).message}`);
      process.exit(2);
    }
  }

  // 选平台
  let platforms = PLATFORMS;
  if (args.platforms?.length) {
    platforms = [];
    for (const id of args.platforms) {
      const p = getPlatform(id);
      if (!p) {
        console.error(`未知平台: ${id}（可选 ${PLATFORMS.map((x) => x.id).join("/")}）`);
        process.exit(2);
      }
      platforms.push(p);
    }
  }

  const master = parseMasterCopy(raw);
  const drafts = generateAll(master, platforms);
  const report = checkDrafts(drafts);

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          master,
          drafts: drafts.map((d) => ({
            platform: d.platform.id,
            title: d.title,
            body: d.body,
            tags: d.tags,
            notes: d.notes,
            check: report.perPlatform.get(d.platform.id),
          })),
          blocked: report.blocked,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`主文案：${master.title}${master.subject ? `（主体：${master.subject}）` : ""}\n`);
    for (const d of drafts) {
      const chk = report.perPlatform.get(d.platform.id)!;
      const badge = chk.blocked
        ? color("31", "⛔ 阻断")
        : chk.findings.length
          ? color("33", "⚠ 警告")
          : color("32", "✓ 通过");
      console.log(`${color("1", `── ${d.platform.name} ─`)} ${badge}`);
      console.log(renderDraft(d));
      if (d.notes.length) for (const n of d.notes) console.log(`  ${color("33", "·")} ${n}`);
      for (const f of chk.findings) {
        const sev = f.severity === "error" ? color("31", "阻断") : color("33", "警告");
        console.log(`  ${sev} 【${f.keyword}】${f.why}`);
        console.log(`         建议：${f.suggest}`);
      }
      console.log("");
    }
    const warnN = drafts.filter((d) => {
      const c = report.perPlatform.get(d.platform.id)!;
      return !c.blocked && c.findings.length > 0;
    }).length;
    const blockN = drafts.filter((d) => report.perPlatform.get(d.platform.id)!.blocked).length;
    console.log(
      report.blocked
        ? color("31", `⛔ ${blockN} 个平台被阻断，${warnN} 个警告 —— 修完 error 再发`)
        : color("32", `✅ 全部通过${warnN ? `（${warnN} 个平台有警告，建议顺手改）` : ""}`),
    );
  }

  if (args.out) {
    const html = renderChecklist(master, drafts, report);
    fs.mkdirSync(path.dirname(path.resolve(args.out)), { recursive: true });
    fs.writeFileSync(args.out, html, "utf8");
    if (!args.json) console.log(`检查单已写入: ${args.out}`);
  }

  const failed = report.blocked || (args.strict && drafts.some((d) => (report.perPlatform.get(d.platform.id)?.findings.length ?? 0) > 0));
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
