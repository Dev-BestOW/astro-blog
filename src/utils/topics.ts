import { TOPICS } from '../lib/topics.mjs';
import { getPublishedPosts, type Post } from './posts';

export type Topic = (typeof TOPICS)[number];
export type TopicSlug = Topic['slug'];

/** 주제별 발행 글(최신순). `TOPICS` 순서, 글이 없는 주제는 뺀다(빈 카드·빈 쪽을 만들지 않게). */
export async function getTopicGroups(): Promise<{ topic: Topic; posts: Post[] }[]> {
  const posts = await getPublishedPosts(); // 최신순, 초안 제외
  return TOPICS.map((topic) => ({
    topic,
    posts: posts.filter((p) => p.data.topic === topic.slug),
  })).filter(({ posts }) => posts.length > 0);
}

/** 주제 쪽 제목 — 태그 쪽("웹 접근성 글 모음 (#accessibility)")과 겹치지 않게. */
export function topicPageTitle(topic: Topic): string {
  return `${topic.name} 주제 모아 보기`;
}

/** 받침 있는 한글로 끝나면 '을', 아니면(받침 없음·영문 등) '를'. */
function objectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? '을' : '를';
}

/** 주제 쪽 설명 — 한 줄 설명 + 편수. */
export function topicPageDescription(topic: Topic, count: number): string {
  return `${topic.summary}${objectParticle(topic.summary)} 다룬 글 ${count}편을 최신순으로 모았습니다.`;
}
