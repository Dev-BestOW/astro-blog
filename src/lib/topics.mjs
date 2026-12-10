// 글 주제 다섯 개 — 순서가 곧 첫 화면 주제 카드 순서다. slug 는 주소(/topics/<slug>/)와 프론트매터 `topic` 값.
// 콘텐츠 스키마(src/content.config.ts)·화면(src/utils/topics.ts)·검사 스크립트(scripts/check-meta.mjs — 대기열 포함)가
// 이 목록 하나를 함께 쓴다. 주제를 더하거나 바꾸면 SPEC 5장과 글들의 `topic` 을 함께 고친다.

export const TOPICS = /** @type {const} */ ([
  { slug: 'accessibility', name: '웹 접근성', summary: '스크린리더·고대비·KWCAG 자동 검사' },
  {
    slug: 'react-design-system',
    name: 'React·디자인 시스템',
    summary: '컴포넌트 설계·폼·라이브러리 배포',
  },
  { slug: 'web-platform', name: 'JavaScript·CSS·브라우저', summary: '새 웹 API·비동기·성능 지표' },
  { slug: 'korean-ui', name: '한국 서비스 화면', summary: '인증번호·사업자번호·약관 동의' },
  { slug: 'search-blog', name: '검색·블로그 운영', summary: '서치 콘솔·네이버·GEO·IndexNow' },
]);

/** @type {['accessibility', 'react-design-system', 'web-platform', 'korean-ui', 'search-blog']} */
export const TOPIC_SLUGS = /** @type {any} */ (TOPICS.map((t) => t.slug));
