import { tagLabels } from '../config';
import type { Post } from './posts';

/** 태그의 화면용 한국어 이름(없으면 undefined — 제품·도구 이름은 번역하지 않는다). */
export function tagLabel(tag: string): string | undefined {
  return tagLabels[tag];
}

/**
 * 태그 쪽 <title> 앞부분(사이트 이름은 BaseLayout 이 40자 안에 들 때만 붙인다).
 * 편수는 넣지 않는다 — 글이 늘 때마다 제목이 바뀌면 "검색만을 위한 잦은 제목 변경"으로 보일 수 있다.
 * 한국어 이름에 이미 태그의 낱말 조각이 들어 있으면(검색 최적화(SEO), 웹 API 등) `#tag` 를 다시 붙이지 않는다(낱말 반복 금지).
 */
export function tagPageTitle(tag: string): string {
  const label = tagLabel(tag);
  if (!label) return `#${tag} 글 모음`;
  const lower = label.toLowerCase();
  const repeats = tag.split('-').some((part) => lower.includes(part));
  return repeats ? `${label} 글 모음` : `${label} 글 모음 (#${tag})`;
}

/**
 * 태그 쪽 meta description 을 모든 태그에 대해 한 번에 만든다(쪽마다 달라야 해서 서로 견줘 봐야 한다).
 * 기본: 최근 글 제목. 글 목록이 다른 두 태그의 설명이 같아지면(최근 글·편수가 같음 — ai·geo 등) 그 태그들은 첫 글 제목으로 쓴다.
 * 글 목록까지 같은 태그(한 편짜리 color·oklch 등)는 같은 내용이라 설명도 같게 둔다 — 태그 이름을 넣어 억지로 가르면
 * 글 제목의 같은 낱말과 겹쳐 설명 안에서 낱말이 반복된다.
 * 편수가 바뀌면 설명도 바뀐다(제목에는 넣지 않음 — tagPageTitle).
 */
export function tagPageDescriptions(postsByTag: Map<string, Post[]>): Map<string, string> {
  const latest = (posts: Post[]) =>
    posts.length === 1
      ? `「${posts[0].data.title}」 한 편이 있습니다.`
      : `최근 글 「${posts[0].data.title}」 등 ${posts.length}편을 최신순으로 모았습니다.`;
  const first = (posts: Post[]) =>
    `첫 글 「${posts[posts.length - 1].data.title}」부터 ${posts.length}편을 모았습니다.`;
  const ids = (posts: Post[]) => posts.map((p) => p.id).join(',');

  const byText = new Map<string, string[]>();
  for (const [tag, posts] of postsByTag) {
    const text = latest(posts);
    byText.set(text, [...(byText.get(text) ?? []), tag]);
  }
  const result = new Map<string, string>();
  for (const [text, tags] of byText) {
    const lists = new Set(tags.map((tag) => ids(postsByTag.get(tag)!)));
    for (const tag of tags) {
      result.set(tag, lists.size > 1 ? first(postsByTag.get(tag)!) : text);
    }
  }
  return result;
}
