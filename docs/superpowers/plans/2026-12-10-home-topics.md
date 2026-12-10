# 첫 화면 주제별 길잡이 — 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 글마다 주제(`topic`)를 정하고, 첫 화면에 주제 카드(카드 안 최근 글 2편)·주제 쪽·손본 글 카드를 만들어 같은 주제의 글을 하나 더 읽게 한다.

**Architecture:** 주제 5개는 `src/lib/topics.mjs` 한 곳에 정의해 콘텐츠 스키마(zod enum)·화면·검사 스크립트(`check-meta.mjs`, 대기열 포함)가 같은 목록을 쓴다. 주제별 글 묶기·주제 쪽 제목·설명은 `src/utils/topics.ts`. 화면은 Astro 정적 쪽(새 `/topics/[topic]/`)과 기존 첫 화면·`PostCard` 수정.

**Tech Stack:** Astro 7(정적 SSG)·TypeScript·Tailwind v4·zod(`astro/zod`). 테스트 프레임워크는 없다 — 검증은 `pnpm check`(astro check + `scripts/check-meta.mjs`)·`pnpm build`·Node 검사 스크립트·Playwright(브라우저 점검, scratch 디렉터리).

**Spec:** `docs/superpowers/specs/2026-12-10-home-topics-design.md`

## Global Constraints

- 주제 5개(순서 고정): `accessibility` 웹 접근성 / `react-design-system` React·디자인 시스템 / `web-platform` JavaScript·CSS·브라우저 / `korean-ui` 한국 서비스 화면 / `search-blog` 검색·블로그 운영. 한 줄 설명은 스펙 5.1 표 그대로.
- `topic` 은 **필수**, 값은 위 slug 하나. 없거나 목록 밖이면 `pnpm check` 실패(발행 글은 스키마, 대기열은 `check-meta.mjs`).
- 색은 대표색 `--accent`(`text-accent`·`border-accent`) 하나만. 새 색·글꼴 금지.
- CLAUDE.md "화면·접근성 규칙": 대비 4.5:1(보조 글자 `text-neutral-600 dark:text-neutral-400`), 누름 영역 24px(`-my-1 py-1`), `word-break: keep-all` 끄지 않음, 화면 글자 한국어.
- korean-seo: 주제 쪽 제목 40자·설명 80자 이내, 필드 안 낱말 반복 0(`repeatedWords`), 태그 쪽 제목과 다름. "매일 1편" 같은 바뀔 수 있는 말을 화면에 넣지 않는다.
- git commit·push 는 하지 않는다(사용자가 함). 각 작업 끝에 **커밋 메시지 추천**(gitmoji + 한국어 한 줄).
- 모든 작업 뒤 `pnpm check && pnpm lint && pnpm format:check && pnpm build` 통과.

## Review Focus

1. **예약 발행 중 빌드가 깨짐** — 대기열 글에 `topic` 이 없으면 `posts/` 로 옮겨진 날 Cloudflare 빌드가 실패한다. `check-meta.mjs` 가 대기열의 `topic` 도 검사해야 한다(작업 1 테스트).
2. **글이 0편인 주제** — 카드도 주제 쪽도 만들지 않는다(빈 쪽·404 링크 없음)(작업 2 테스트).
3. **초안(`draft: true`) 글** — 주제 편수·카드 최근 2편·주제 쪽에 들어가지 않는다(`getPublishedPosts` 기준)(작업 2 테스트).
4. **시리즈가 아닌 글·시리즈 편 번호** — 배지는 시리즈 글에만, 번호는 시리즈 쪽 순서와 같다(작업 3 테스트).
5. **2쪽 이후 목록** — 첫 화면 머리·주제 카드가 `/2/` 이후에 나오지 않고 h1 이 하나다(작업 4 테스트).

---

### Task 1: 주제 정의·스키마·글 44개 배정

**Files:**

- Create: `src/lib/topics.mjs`
- Modify: `src/content.config.ts`, `scripts/check-meta.mjs`, `src/content/posts/*.md(x)`(36), `content-queue/*.md`(8)
- Docs: `docs/SPEC.md`(5장 먼저), `CLAUDE.md`("글 쓰는 법" 프론트매터 목록), `content-queue/README.md`(예시)

**Interfaces:**

- Produces:
  - `src/lib/topics.mjs`: `export const TOPICS = /** @type {const} */ ([{ slug, name, summary }, …])`(5개, 스펙 5.1 순서·글자 그대로), `export const TOPIC_SLUGS`(slug 배열).
  - 스키마: `topic: z.enum(TOPIC_SLUGS)` 필수 → 글 데이터 `post.data.topic` 은 `'accessibility' | 'react-design-system' | 'web-platform' | 'korean-ui' | 'search-blog'`.
  - `check-meta.mjs`: `export function checkTopic(value: string | undefined): string[]` — 문제 목록(없으면 `[]`). `main()` 이 두 폴더 모두에 적용, 문제는 실패로.

- [ ] **Step 1: 배정표 만들기 → 사용자 확인(게이트)**
      발행 36편 + 대기열 8편의 표(파일 · 제목 · 태그 · 제안 주제 · 한 줄 이유)를 만들어 보여 주고 확인받는다. 기준: 글이 **푸는 문제**의 주제 하나(예: "구글 서치 콘솔 첫 3주" → `search-blog`, "약관 전체 동의 체크박스" → `korean-ui` 또는 `accessibility` 중 사용자 선택). **확인 전에는 파일을 고치지 않는다.**

- [ ] **Step 2: SPEC 5장 프론트매터에 `topic` 추가**(스키마 변경 전 — CLAUDE.md 규칙)

- [ ] **Step 3: 실패하는 검사 먼저** — `checkTopic` 을 쓰는 확인 스크립트(scratch)

```js
import { checkTopic } from './scripts/check-meta.mjs';
assert.deepEqual(checkTopic('accessibility'), []);
assert.equal(checkTopic(undefined).length, 1);      // 없음
assert.equal(checkTopic('a11y').length, 1);         // 목록 밖
```

Run: `node <scratch>/topic-check.mjs` → Expected: FAIL(`checkTopic` 없음)

- [ ] **Step 4: `src/lib/topics.mjs`·`checkTopic`·`main()` 적용·스키마 `topic` 필수 구현**
      `check-meta.mjs` 는 `readField(source, 'topic')` 로 읽는다. 실패 문구 예: `topic 없음 — accessibility·react-design-system·web-platform·korean-ui·search-blog 중 하나`.

- [ ] **Step 5: 검사 통과 + 지금 글들이 실패하는지 확인**
      Run: `node <scratch>/topic-check.mjs` → PASS. Run: `corepack pnpm check` → Expected: FAIL(44편 `topic` 없음 — 스키마·check-meta 둘 다 잡는지 본다).

- [ ] **Step 6: 확인받은 배정표대로 44개 파일에 `topic: <slug>` 한 줄**(`tags` 줄 바로 아래). 본문·다른 필드는 건드리지 않는다(`updatedDate` 올리지 않음 — 화면에 안 보이는 분류 변경).

- [ ] **Step 7: 통과 확인**
      Run: `corepack pnpm check && corepack pnpm lint && corepack pnpm format:check && corepack pnpm build` → 모두 통과. 대기열 글 하나에서 `topic` 줄을 잠깐 지워 `pnpm check` 가 실패하는지 보고 되돌린다.

- [ ] **Step 8: 문서** — CLAUDE.md "글 쓰는 법" 프론트매터 목록에 `topic`(필수, 다섯 slug), `content-queue/README.md` 예시에 `topic`, `scripts/publish-next.mjs` 가 프론트매터를 그대로 옮기는지 읽어 확인(변경 없음이면 그렇다고 기록).

- [ ] **Step 9: 커밋 메시지 추천** — `🗃️ 글마다 주제(topic) 필드 추가 — 다섯 주제, 대기열까지 검사`

---

### Task 2: 주제별 글 묶기·주제 쪽

**Files:**

- Create: `src/utils/topics.ts`, `src/pages/topics/[topic].astro`

**Interfaces:**

- Consumes: `TOPICS`·`TOPIC_SLUGS`(Task 1), `getPublishedPosts(): Promise<Post[]>`(최신순, 초안 제외 — 기존).
- Produces (`src/utils/topics.ts`):
  - `type Topic = (typeof TOPICS)[number]`, `type TopicSlug = Topic['slug']`
  - `getTopicGroups(): Promise<{ topic: Topic; posts: Post[] }[]>` — `TOPICS` 순서, 글 0편 주제는 **빼고**, `posts` 는 최신순.
  - `topicPageTitle(topic: Topic): string` → `` `${topic.name} 주제 모아 보기` ``
  - `topicPageDescription(topic: Topic, count: number): string` → `` `${topic.summary}을 다룬 글 ${count}편을 최신순으로 모았습니다.` ``(조사: summary 끝 글자가 받침 있는 한글이면 "을", 아니면 "를" — 지금 다섯 개는 모두 "를")

- [ ] **Step 1: 실패하는 검사(빌드 결과 기준, scratch 스크립트)** — `dist/topics/<slug>/index.html` 을 읽어:
  - 주제 쪽 수 = 발행 글이 1편 이상인 주제 수(지금은 5). 글 0편 주제의 쪽·링크는 없다 — 확인: 주제 하나의 글을 모두 `draft: true` 로 잠깐 바꿔 빌드하면 그 쪽이 사라지고 첫 화면 카드도 4개가 되는지 보고 되돌린다(Task 4 뒤에 한 번 더).
  - 각 쪽 `<title>` 이 `topicPageTitle` 형식, 40자 이하, 태그 쪽 제목 37개와 겹치지 않음. 설명 80자 이하, `repeatedWords` 빈 배열.
  - 각 쪽 글 목록의 글 수 = 그 주제의 **발행** 글 수(초안 제외), h1 = 주제 이름.
    Run: `corepack pnpm build && node <scratch>/topics-check.mjs` → Expected: FAIL(쪽 없음)

- [ ] **Step 2: `src/utils/topics.ts` 와 `src/pages/topics/[topic].astro` 구현**
      주제 쪽: `BaseLayout title={topicPageTitle} description={topicPageDescription}`, h1 = 이름, 그 아래 `summary · N편`(`text-neutral-600 dark:text-neutral-400`), `PostCard` 목록(`divide-y`), 아래 `← 첫 화면` 링크. 쪽 이동 없음. `/topics/` 목록 쪽은 만들지 않는다.

- [ ] **Step 3: 통과 확인** — `corepack pnpm build && node <scratch>/topics-check.mjs` → PASS. 검증 4종 통과.

- [ ] **Step 4: 커밋 메시지 추천** — `✨ 주제 쪽(/topics/…) 추가 — 주제별 글 모아 보기`

---

### Task 3: 글 카드 한 줄 정리(④)

**Files:**

- Modify: `src/components/PostCard.astro`, `src/utils/posts.ts`

**Interfaces:**

- Produces: `getSeriesPosition(post: Post): Promise<{ name: string; number: number } | null>` in `src/utils/posts.ts` — `getSeriesContext` 의 `index + 1`, 시리즈가 아니면 `null`.
- Consumes: `readingTimeMinutes(body)`·`formatDate`(기존).

- [ ] **Step 1: 실패하는 검사(빌드 결과)** — `dist/index.html` 의 첫 글 카드(현재 최신 글, 시리즈 글)에 `BestOW UI 만들기 · <번호>` 와 `N분` 이 있고, 그 번호가 `dist/series/BestOW UI 만들기/index.html` 목록에서 그 글의 순번과 같다. 시리즈가 아닌 글(예: `/tags/javascript/` 의 `structured-clone` 카드)에는 배지가 없다.
      Run: `corepack pnpm build && node <scratch>/card-check.mjs` → FAIL

- [ ] **Step 2: 구현** — 메타 한 줄: `[배지] 날짜 · N분 · #태그…`, `flex flex-wrap items-center gap-x-2 gap-y-1`. 배지는 작은 글자(`text-xs`) 테두리·옅은 바탕, 대표색 글자 대비 4.5:1 확인. 태그 링크 `-my-1 py-1` 유지.

- [ ] **Step 3: 통과 확인** — 검사 PASS, 검증 4종 통과. 390·320 에서 카드 메타가 넘치지 않음(가로 넘침 0).

- [ ] **Step 4: 커밋 메시지 추천** — `💄 글 카드 메타 한 줄 — 시리즈 편 번호·읽는 시간`

---

### Task 4: 첫 화면(①②③ + 주제 카드)·소개 쪽

**Files:**

- Modify: `src/pages/[...page].astro`, `src/pages/about.astro`, `src/styles/global.css`(③ 소제목 클래스가 필요하면)

**Interfaces:**

- Consumes: `getTopicGroups()`(Task 2), `getAllSeries()`·`getPublishedPosts()`(기존), `siteConfig.description`.

- [ ] **Step 1: 실패하는 검사(빌드 결과)** — `dist/index.html`:
  - h1 정확히 1개, 글자 = `siteConfig.description`. 머리 줄에 `글 <발행 글 수>편` 과 `/series/BestOW%20UI…` 링크.
  - "주제별로 보기" 소제목 다음에 주제 카드 5개(글 있는 주제 수), 카드마다 `/topics/<slug>/` 링크 1개 이상·글 링크 ≤2·편수.
  - 카드의 글 2편 = 그 주제 최신 2편(Task 2 결과와 대조).
  - `dist/2/index.html`: h1 1개("최근 글 · 2페이지"), "주제별로 보기" 없음.
  - `<title>` 은 그대로 `BestOW's Blog`.
    Run: `corepack pnpm build && node <scratch>/home-check.mjs` → FAIL

- [ ] **Step 2: 구현** — 스펙 5.3 순서. 카드: 휴대폰 1열, `sm` 2열(마지막 홀로면 `sm:col-span-2`), 카드 전체를 링크로 감싸지 않음, `hover:border-accent`. ③ 소제목: `border-l-[3px] border-accent pl-2`. 기존 시리즈 구역은 지우고 머리 줄 링크로(②).
- [ ] **Step 3: 소개 쪽** — "주로 쓰는 주제" 를 `TOPICS` 로 그려 5줄(이름 → `/topics/<slug>/` 링크 + 기존 설명 문장 유지, 5번째는 "서치 콘솔·네이버 서치어드바이저·GEO·IndexNow 로 블로그와 문서 사이트를 검색에 드러낸 기록").
- [ ] **Step 4: 통과 확인** — 검사 PASS, 검증 4종 통과.
- [ ] **Step 5: 브라우저 점검(CLAUDE.md)** — `pnpm preview` + Playwright(`channel: 'chrome'`): `/`·`/2/`·`/topics/accessibility/`·`/tags/react/`·`/about/` 에서 axe 위반 0(1440·390 × 라이트·다크), 가로 넘침 0(320·390), 스크린샷 확인. 390 에서 `/` 의 "최근 글" 소제목 top ≤ 화면 높이 × 2.5. 끝나면 preview 를 끈다(사용자가 켜 두길 원하면 유지).
- [ ] **Step 6: 기록** — SPEC 변경 이력 한 줄(+ 5장·쪽 구성), ROADMAP "편의성·디자인 다음 묶음" → HISTORY, ROADMAP 에 "글 쪽 함께 읽을 글을 주제 기준으로" 후보 추가.
- [ ] **Step 7: 커밋 메시지 추천** — `✨ 첫 화면 주제별 길잡이 — 주제 카드·소개 문장 제목·구역 소제목` (본문 글머리표로 ①~④·소개 쪽·문서)
