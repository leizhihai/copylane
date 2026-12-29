/**
 * 平台规范表 —— 决定同一条主文案在不同平台长什么样。
 * 数据是公开的平台产品规范整理（2026 版），可随时改这个表新增平台。
 */
export interface PlatformSpec {
  id: string;
  name: string;
  /** 标题字数上限（含标点，按可见字符计） */
  titleMax: number;
  /** 正文建议区间；超上限会被生成器重写压缩，而非硬裁 */
  bodyMax: number;
  /** 话题/标签写法 */
  tagStyle: "hash" | "topic" | "none";
  /** 话题数量建议 */
  tagCount: [number, number];
  /** 正文风格策略 */
  style: "punchy" | "note" | "neutral" | "minimal";
  /** 互动引导话术（每平台的行话不同） */
  cta: string;
  /** 该平台的标题习惯（生成器据此调钩子位置） */
  titleHint: string;
}

export const PLATFORMS: PlatformSpec[] = [
  {
    id: "douyin",
    name: "抖音",
    titleMax: 30,
    bodyMax: 500,
    tagStyle: "hash",
    tagCount: [3, 5],
    style: "punchy",
    cta: "评论区聊聊，想看的扣 1",
    titleHint: "钩子放句首，口语化，带数字更好",
  },
  {
    id: "xhs",
    name: "小红书",
    titleMax: 20,
    bodyMax: 1000,
    tagStyle: "hash",
    tagCount: [5, 10],
    style: "note",
    cta: "觉得有用就收藏，下次找得到",
    titleHint: "短句 + emoji 感，人称「我」的分享视角",
  },
  {
    id: "bilibili",
    name: "B站",
    titleMax: 40,
    bodyMax: 1000,
    tagStyle: "topic",
    tagCount: [3, 6],
    style: "neutral",
    cta: "三连支持一下，下期继续更新",
    titleHint: "信息密度高，可带限定词（实测/教程/排雷）",
  },
  {
    id: "weixin",
    name: "视频号",
    titleMax: 16,
    bodyMax: 300,
    tagStyle: "hash",
    tagCount: [2, 3],
    style: "minimal",
    cta: "转发给需要的朋友",
    titleHint: "极短，中老年也看得懂的白话",
  },
];

export function getPlatform(id: string): PlatformSpec | undefined {
  return PLATFORMS.find((p) => p.id === id);
}
