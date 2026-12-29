import { lint, hasErrors } from "copylint";
import type { PlatformDraft } from "./generate.js";

export interface PlatformCheck {
  /** copylint 的 finding，保留原文位置，供 HTML 锚定 */
  findings: ReturnType<typeof lint>["findings"];
  blocked: boolean;
  zeroWidth: number;
}

export interface CheckReport {
  perPlatform: Map<string, PlatformCheck>;
  /** 任一平台被 error 挡下 → 整条流水线失败 */
  blocked: boolean;
}

/** 对每个平台的成品文案跑 copylint —— 这就是流水线的合规闸门 */
export function checkDrafts(drafts: PlatformDraft[]): CheckReport {
  const perPlatform = new Map<string, PlatformCheck>();
  let blocked = false;
  for (const d of drafts) {
    const text = `${d.title}\n${d.body}\n${d.tags.join(" ")}`;
    const r = lint(text);
    const b = hasErrors(r);
    if (b) blocked = true;
    perPlatform.set(d.platform.id, { findings: r.findings, blocked: b, zeroWidth: r.zeroWidthCount });
  }
  return { perPlatform, blocked };
}
