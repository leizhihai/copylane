/**
 * 主文案（master copy）解析：创作者只维护一份「原文」，
 * 其余平台版本由 generate.ts 按规范派生。
 *
 * 主文案格式（宽松，都可省略）：
 *   # 标题（第一行以 # 开头，或第一行非空且无句号的短行）
 *   正文……
 *   标签 #护肤 #测评 #好物        ← 行内 #xxx 连续出现视为标签
 *   产品：xx面霜                  ← 可选，供生成器写进平台文案
 */
export interface MasterCopy {
  title: string;
  body: string;
  tags: string[];
  /** 从正文首句/产品行提取的主体名词（如「xx面霜」），平台文案用它造句 */
  subject: string | null;
}

const HASH_TAG = /#([^\s#，,。.！!？?：:；;（）()【】[\]]{1,20})/g;

export function parseMasterCopy(raw: string): MasterCopy {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  let title = "";
  let bodyStart = 0;

  for (let i = 0; i < Math.min(lines.length, 3); i++) {
    const t = lines[i].trim();
    if (!t) continue;
    // 形式一：# 标题
    if (/^#\s+\S/.test(t)) {
      title = t.replace(/^#\s+/, "").trim();
      bodyStart = i + 1;
      break;
    }
    // 形式二：首行短句且无句末标点 → 当标题（不带 # 的裸标题）
    if (i === 0 && t.length <= 40 && !/[。！？!?…]$/.test(t) && !t.includes("#")) {
      title = t;
      bodyStart = 1;
      break;
    }
    break;
  }

  const bodyLines = lines.slice(bodyStart);
  const body = bodyLines.join("\n").trim();

  // 标签：全文 #xxx（去重、保序）
  const tags: string[] = [];
  for (const m of body.matchAll(HASH_TAG)) {
    if (!tags.includes(m[1])) tags.push(m[1]);
  }

  // 主体提取：显式「产品：」行优先，否则取正文第一个「xx（的）+名词」短语
  let subject: string | null = null;
  const prodLine = body.match(/^\s*(?:产品|主题|对象)\s*[:：]\s*(.+)$/m);
  if (prodLine) {
    subject = prodLine[1].trim().replace(/[。！？]$/, "");
  } else {
    const firstPara = body.split(/\n/).find((l) => l.trim()) ?? "";
    const m = firstPara.match(/(?:^|[，,。！？\s])(【?[\u4e00-\u9fffA-Za-z0-9]{2,12}】?(?:的)?(?:面霜|精华|面膜|手机|耳机|笔电|软件|工具|课程|本子|杯子|零食|猫粮|狗粮|支架|灯|键盘|鼠标)(?:Pro|Plus|Max)?)/);
    if (m) subject = m[1].replace(/【|】/g, "");
  }

  // 正文去掉标签尾巴与产品行（生成时再按平台拼回）
  const bodyClean = body
    .split("\n")
    .filter((l) => !/^\s*(?:产品|主题|对象)\s*[:：]/.test(l))
    .map((l) => l.replace(HASH_TAG, "").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title: title || "未命名", body: bodyClean, tags, subject };
}

/** 可见字符数（emoji 按 1 算，与各平台计数口径接近） */
export function visibleLength(s: string): number {
  return Array.from(s.replace(/\s+/g, " ")).length;
}
