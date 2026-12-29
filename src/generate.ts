import type { MasterCopy } from "./parse.js";
import { visibleLength } from "./parse.js";
import type { PlatformSpec } from "./platforms.js";

export interface PlatformDraft {
  platform: PlatformSpec;
  title: string;
  body: string;
  tags: string[];
  /** 生成器做的调整，展示在检查单里让作者知道改了什么 */
  notes: string[];
}

/** 按平台字数上限压标题：保留钩子（前半），尾部若截断补省略号 */
function fitTitle(title: string, max: number, notes: string[]): string {
  const chars = Array.from(title);
  if (chars.length <= max) return title;
  // 优先在最后一个标点处断（更自然），没有就硬截
  const cutAt = (() => {
    for (let i = Math.min(max - 1, chars.length - 1); i > 4; i--) {
      if (/[，,、：:；;！!？?]/.test(chars[i])) return i;
    }
    return max - 1;
  })();
  notes.push(`标题超长（${chars.length} 字 > ${max}），已在 ${cutAt} 字处断句`);
  return chars.slice(0, cutAt).join("").replace(/[，,、：:；;]+$/, "") + "…";
}

/** 压正文到上限：整段保留，尾部截断；按句子边界找断点 */
function fitBody(body: string, max: number, notes: string[]): string {
  const chars = Array.from(body);
  if (chars.length <= max) return body;
  const head = chars.slice(0, max);
  let cut = max;
  for (let i = max - 1; i > max * 0.6; i--) {
    if (/[。！？!?\n]/.test(head[i])) { cut = i + 1; break; }
  }
  notes.push(`正文超长（${chars.length} 字 > ${max}），截断至 ${cut} 字（句号边界）`);
  return head.slice(0, cut).join("").replace(/\n+$/, "") + (cut < max ? "…" : "");
}

/** 标签选择：按平台数量区间裁剪；不足时用主体兜底标签 */
function fitTags(tags: string[], spec: PlatformSpec, subject: string | null, notes: string[]): string[] {
  let list = tags.slice();
  const [lo, hi] = spec.tagCount;
  if (list.length === 0 && subject) {
    list = [subject.replace(/【|】/g, "")];
    notes.push("主文案无标签，已用产品主体兜底 1 个话题");
  }
  if (list.length > hi) {
    notes.push(`话题 ${list.length} 个 > ${spec.name} 建议 ${hi} 个，已保留前 ${hi} 个`);
    list = list.slice(0, hi);
  }
  return list;
}

function renderTags(tags: string[], spec: PlatformSpec): string {
  if (spec.tagStyle === "none") return "";
  if (spec.tagStyle === "topic") return tags.map((t) => `【${t}】`).join("");
  return tags.map((t) => `#${t}`).join(" ");
}

/**
 * 平台风格改写：只做「风格层」操作（句式、引导语、排版），不改事实内容。
 * 事实层的合规由 copylint 负责（见 check.ts）。
 */
function styleBody(body: string, spec: PlatformSpec, master: MasterCopy, notes: string[]): string {
  const paras = body.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  let out: string[];

  switch (spec.style) {
    case "punchy": {
      // 抖音：短句化，每段一行，段间空行；口语标记
      out = paras.map((p) => p.replace(/；/g, "。\n"));
      if (out.length > 6) {
        out = out.slice(0, 6);
        notes.push(`抖音正文只保留前 ${out.length} 段（竖屏浏览习惯）`);
      }
      break;
    }
    case "note": {
      // 小红书：第一人称笔记口吻，加 emoji 分段符（保守：只在段首加一个圆点）
      out = paras.map((p, i) => (i === 0 ? p : `· ${p}`));
      break;
    }
    case "neutral": {
      // B 站：平铺直叙，补一行「时间戳/章节」占位提示
      out = [...paras];
      break;
    }
    case "minimal": {
      // 视频号：只留第一段 + 一个引导
      out = paras.slice(0, 1);
      if (paras.length > 1) notes.push(`视频号正文压缩为 1 段（${spec.bodyMax} 字内优先单句）`);
      break;
    }
  }

  let text = out.join("\n\n");
  // 各平台互动引导（风格行话不同）
  if (spec.cta && !text.includes(spec.cta)) {
    text = `${text}\n\n${spec.cta}`;
  }
  return text;
}

export function generateAll(master: MasterCopy, platforms: PlatformSpec[]): PlatformDraft[] {
  return platforms.map((platform) => {
    const notes: string[] = [];

    // 标题：按平台钩子习惯 + 字数上限
    let title = master.title;
    if (platform.id === "xhs" && master.subject && !title.includes(master.subject)) {
      notes.push(`小红书标题加入主体「${master.subject}」（搜索入口更明确）`);
      title = `${master.subject}｜${title}`;
    }
    if (platform.style === "punchy" && !/\d/.test(title)) {
      // 抖音偏好含数字的标题（信息密度高），但不硬编数字，只提示
      notes.push("建议：抖音标题带个数字（实测/3 步/￥99）更抓眼");
    }
    title = fitTitle(title, platform.titleMax, notes);

    // 正文
    let body = styleBody(master.body, platform, master, notes);
    body = fitBody(body, platform.bodyMax, notes);

    // 标签
    const tags = fitTags(master.tags, platform, master.subject, notes);

    return { platform, title, body, tags, notes };
  });
}

/** 单平台渲染成可直接粘贴的成品（标题 / 正文 / 话题 三块） */
export function renderDraft(d: PlatformDraft): string {
  const tags = renderTags(d.tags, d.platform);
  const parts = [`【标题】${d.title}`, `【正文】${d.body}`];
  if (tags) parts.push(`【话题】${tags}`);
  return parts.join("\n\n");
}

export { renderTags, visibleLength };
