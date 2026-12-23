// 글이 1편뿐인 태그 쪽은 그 글과 내용이 거의 같다 — 검색에는 넣지 않는다(태그 쪽의 noindex 와 사이트맵 제외가 같은 기준을 쓴다).
// astro.config.mjs 에서 불러서 astro:content 를 못 쓰므로 글 파일을 직접 읽는다(sitemap-lastmod.mjs 와 같은 이유).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 이 편수 이상인 태그 쪽만 검색에 넣는다 */
export const MIN_INDEXED_TAG_POSTS = 2;

/** 태그 → 발행 글 수(초안 제외) */
export function tagCounts(postsDir) {
  const counts = new Map();
  for (const file of readdirSync(postsDir)) {
    if (!/\.mdx?$/.test(file)) continue;
    const frontmatter = readFileSync(join(postsDir, file), 'utf8').match(
      /^---\n([\s\S]*?)\n---/,
    )?.[1];
    if (!frontmatter) throw new Error(`${file}: frontmatter 가 없어요`);
    if (/^draft:\s*true/m.test(frontmatter)) continue;
    const list = frontmatter.match(/^tags:\s*\[([\s\S]*?)\]/m)?.[1];
    // 다른 형식이면 조용히 틀리지 않게 빌드를 멈춘다
    if (list === undefined) throw new Error(`${file}: tags 를 [ ] 목록으로 읽지 못했어요`);
    for (const [, tag] of list.matchAll(/['"]([^'"]+)['"]/g))
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return counts;
}

/** @astrojs/sitemap 의 filter — 태그 쪽이면 글 수를 본다. 그 밖의 쪽은 true */
export function indexedTagFilter(postsDir) {
  const counts = tagCounts(postsDir);
  return (page) => {
    const tag = new URL(page).pathname.match(/^\/tags\/([^/]+)\/$/)?.[1];
    return !tag || (counts.get(decodeURIComponent(tag)) ?? 0) >= MIN_INDEXED_TAG_POSTS;
  };
}
