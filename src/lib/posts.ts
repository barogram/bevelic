import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export const topicLabels: Record<string, string> = {
  backend: '后端开发', ai: 'AI 与开发工具', devops: '部署与排障', frontend: '前端开发',
  tools: '工具', architecture: '系统设计', beginner: '入门笔记',
};
export const seriesLabels: Record<string, string> = {
  reconciliation: '机构文件对账', 'bank-platform': '银行基础平台',
  'ai-workflow': 'AI 辅助开发', qmd: 'QMD 索引维护', openclaw: 'OpenClaw 工具笔记',
};
export async function posts() {
  return (await getCollection('posts')).sort((a, b) =>
    period(b).localeCompare(period(a)) ||
    Date.parse(b.data.pubDatetime) - Date.parse(a.data.pubDatetime) || a.data.slug.localeCompare(b.data.slug));
}
export const postUrl = (post: Post) => `/blog/${post.data.slug}/`;
export const shortDate = (post: Post) => post.data.pubDatetime.slice(0, 10);
export const period = (post: Post) => post.data.archivePeriod ?? shortDate(post);
export const archiveDate = (post: Post) => post.data.retrospective ? shortDate(post).slice(0, 4) : period(post);
export const feedDate = (post: Post) => post.data.retrospective && post.data.recordedOn ?
  `${post.data.recordedOn}T00:00:00+08:00` : post.data.pubDatetime;
export const tagSlug = (tag: string) => tag.replace(/[\s&/]+/g, '-');
export function related(post: Post, all: Post[]) {
  const tags = new Set(post.data.tags);
  return all.filter(p => p.id !== post.id).map(p => ({
    post: p,
    score: (post.data.series && post.data.series === p.data.series ? 20 : 0) +
      (post.data.topic === p.data.topic ? 2 : 0) + p.data.tags.filter(tag => tags.has(tag)).length * 3,
  })).filter(p => p.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map(p => p.post);
}
