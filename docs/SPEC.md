# Astro 개발 블로그 — 프로젝트 스펙 (v1)

> 이 문서는 프로젝트의 단일 기준(Single Source of Truth)입니다.
> 모든 작업은 이 스펙을 먼저 참고한 뒤 진행합니다. 결정이 바뀌면 이 문서를 갱신합니다.
> v1 이후 남은 작업의 실행 백로그는 [ROADMAP.md](./ROADMAP.md) 참고.

- **작성일**: 2026-07-06
- **상태**: 확정 (v1 / MVP)
- **런타임**: Node 25, pnpm 10

---

## 1. 핵심 결정 사항

| 항목     | 결정                                   | 비고                                                                                                                                                                                                     |
| -------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 배포     | **Cloudflare (Git 연동)**              | 정적 SSG, main push 시 자동 배포                                                                                                                                                                         |
| 배포 URL | **https://jiwon-seok.com**             | Cloudflare Registrar 커스텀 도메인(apex), GitHub `Dev-BestOW/astro-blog` 연동                                                                                                                            |
| 렌더링   | **완전 정적 (SSG)** `output: 'static'` | 어댑터 불필요                                                                                                                                                                                            |
| UI 방향  | **미니멀**                             | 타이포/여백 중심, 다크모드                                                                                                                                                                               |
| 인터랙션 | **순수 Astro (프레임워크 없음)**       | 필요 시 순수 `<script>`만 사용                                                                                                                                                                           |
| 쪽 전환  | **CSS 문서 간 View Transitions**       | `global.css` `@view-transition`(동작 줄이기면 끔)·머리글 `site-header` 이름. JS·`<ClientRouter />` 없음, 미지원 브라우저는 즉시 이동. 같은 `view-transition-name` 이 한 쪽에 둘이면 전환 전체가 취소된다 |

---

## 2. 기술 스택

| 영역            | 선택                                                     |
| --------------- | -------------------------------------------------------- |
| 프레임워크      | Astro 5.x                                                |
| 언어            | TypeScript (strict)                                      |
| 콘텐츠          | Content Collections + MDX                                |
| 스타일          | Tailwind CSS v4 (`@tailwindcss/vite`)                    |
| 코드 하이라이팅 | Shiki (Astro 내장, 빌드타임)                             |
| 이미지          | `astro:assets` (빌드타임 최적화)                         |
| 피드/사이트맵   | `@astrojs/rss`, `@astrojs/sitemap`                       |
| OG 이미지       | satori + @resvg/resvg-js (빌드타임 PNG, Pretendard 폰트) |
| 패키지 매니저   | pnpm                                                     |

**원칙:** 클라이언트 JS 페이로드 최소화. 다크모드 토글·TOC 스크롤 하이라이트만 수 줄의 순수 스크립트로 처리.

---

## 3. 기능 범위

### MVP (v1)

- [ ] 글 목록 / 상세 페이지 (`/`, `/posts/[slug]`)
- [ ] 태그 분류 (`/tags`, `/tags/[tag]`)
- [ ] Markdown / MDX 작성 (코드블록, 이미지 최적화)
- [ ] 목차(TOC) 자동 생성
- [ ] 읽기 시간 표시
- [ ] 다크모드 토글
- [ ] RSS 피드 (`/rss.xml`)
- [ ] 사이트맵
- [ ] SEO: OpenGraph 메타 + OG 이미지 자동 생성
- [ ] 반응형 + 접근성(시맨틱 HTML, 키보드 내비)

### 백로그 (v2)

- [x] 검색 (Pagefind — 정적 클라이언트 검색, CF Pages와 궁합 좋음) ✅
- [x] 댓글 (giscus) ✅
- [x] 시리즈/연재 그룹핑 ✅
- [x] 주제별 길잡이(첫 화면 주제 카드·`/topics/[topic]`) ✅
- [ ] 다국어(i18n)
- [ ] 조회수

---

## 4. 디렉터리 구조

```
src/
  content/
    posts/           # .md / .mdx 글
    config.ts        # 컬렉션 스키마(zod)
  components/         # PostCard, TOC, ThemeToggle ...
  layouts/           # BaseLayout, PostLayout
  pages/
    index.astro
    posts/[...slug].astro
    tags/index.astro
    tags/[tag].astro
    topics/[topic].astro  # 주제 쪽(글 있는 주제만, /topics/ 목록 쪽 없음)
    rss.xml.ts
  styles/
public/               # 폰트, 파비콘, 정적 이미지
docs/
  SPEC.md             # 이 문서
astro.config.mjs
```

---

## 5. 콘텐츠 스키마 (프론트매터)

```ts
// src/content.config.ts
title: string
description: string
pubDate: Date
updatedDate?: Date
tags: string[]
topic: 'accessibility' | 'react-design-system' | 'web-platform' | 'korean-ui' | 'search-blog'  // 필수, 주제 하나
draft: boolean = false        // true면 빌드에서 제외
heroImage?: image()
series?: string               // 연재 이름. 같은 값끼리 /series/[name]으로 묶임
seriesOrder?: number          // 시리즈 내 순서(오름차순). 없으면 pubDate 오름차순
```

- **시리즈**: `series`가 같은 글끼리 하나의 연재로 묶인다. 순서는 `seriesOrder`(오름차순) → 동률/미지정 시 `pubDate`(오름차순, 1편이 먼저). `/series`(전체 목록)·`/series/[name]`(연재 상세)에서 탐색하고, 글 상세 상단엔 연재 한 줄(시리즈 이름·"N편 / 전체 M편")과 접힌 전체 목차(`<details>`, 현재 편 강조), 하단엔 이전/다음 편 이동을 제공한다.
- **주제(`topic`, 필수)**: 글마다 주제 하나. 다섯 주제(순서·이름·한 줄 설명)는 `src/lib/topics.mjs` 의 `TOPICS` 한 곳에서 정의하고 스키마(zod enum)·첫 화면 주제 카드·주제 쪽(`/topics/<slug>/`)·`scripts/check-meta.mjs`(대기열 글까지 — 컬렉션 밖이라 스키마로 못 잡음)가 같은 목록을 쓴다. 값이 없거나 목록 밖이면 `pnpm check` 실패. 태그와 달리 화면 길잡이용 분류라, 글이 **푸는 문제**로 하나를 고른다(예: 약관 동의 체크박스 → 한국 서비스 화면). 주제를 바꿔도 `updatedDate` 는 올리지 않는다.
- **태그 표시 이름**: `tags` 값은 영어 소문자(주소 `/tags/<tag>/` 그대로). 화면용 한국어 이름은 `src/config.ts` 의 `tagLabels`(제품·도구 이름은 넣지 않음 — 없으면 `#tag` 로만 보임). 태그 쪽 제목은 `tagPageTitle`(한국어 이름 + `#tag`, 편수는 넣지 않음), 설명은 `tagPageDescriptions`(최근 글 제목, 글 목록이 다른 태그끼리 겹치면 첫 글 제목) — `src/utils/tags.ts`. 새 태그를 쓰면 `tagLabels` 에 한국어 이름을 더할지 정한다. 글 카드·글 머리의 태그는 영어 그대로.
- **heroImage / OG 정책**: `heroImage`는 **본문 상단 표시 전용**. 소셜 미리보기(OG)는 `heroImage` 유무와 무관하게 **satori 생성 PNG로 통일**(브랜드 일관성·항상 1200×630 보장). heroImage를 OG로 대체하려면 `BaseLayout`의 `image` prop만 조건부로 바꾸면 됨(소규모).

---

## 6. 품질 / 운영

- ESLint + Prettier ✅ (`pnpm lint`/`format`)
- `astro check` (타입 검사) + `scripts/check-meta.mjs`(글 제목 40·설명 80자 — 발행 글·대기열, 낱말 반복은 경고) — 둘 다 `pnpm check`
- GitHub Actions CI ✅: PR·비-main push에서 `check`+`lint`+`format:check`+`build` (`.github/workflows/ci.yml`)
- Lighthouse 목표: Performance / SEO / Accessibility **95+**

### 배포 파이프라인

1. 로컬 `pnpm build` → `dist/` 정적 산출물
2. Cloudflare Pages에 GitHub 레포 연결
   - 빌드 명령: `pnpm build`
   - 출력 디렉터리: `dist`
   - 자동 프리뷰(PR) / 프로덕션(main) 배포

---

## 7. 마일스톤

| 단계            | 내용                                                                | 상태                                                               |
| --------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **M1 스캐폴딩** | 프로젝트 생성, Tailwind/MDX/컬렉션 스키마, 레이아웃 골격            | ✅                                                                 |
| **M2 콘텐츠**   | 목록/상세/태그 페이지, TOC, 읽기시간, 코드 하이라이팅, 페이지네이션 | ✅                                                                 |
| **M3 SEO/피드** | RSS, 사이트맵, OG 이미지, 다크모드                                  | ✅ (RSS·사이트맵·다크모드·OG메타 + satori OG 이미지 자동생성 완료) |
| **M4 배포**     | Cloudflare 연결, Lighthouse 95+ 확인                                | ✅ (A11y·SEO·BestPractices 100, LCP 130ms/CLS 0)                   |
| **v2 백로그**   | Pagefind 검색, giscus 댓글, 시리즈                                  | ⬜                                                                 |

---

## 변경 이력

- 2027-01-02: Bing Webmaster Tools 등록(사용자) — 사이트맵 `sitemap-index.xml` 성공(목차 파일이라 발견된 주소 1), 첫 화면·글 7편·주제 모음 2쪽을 URL 제출. 등록 직후 검색 성능(11/13–12/31)은 노출 1·클릭 0. 왼쪽 메뉴에 URL Submission 이 안 보이면 `https://www.bing.com/webmasters/submiturl?siteUrl=https://jiwon-seok.com/` 로 바로 연다. Bing 의 "제목·설명이 너무 짧음" 추천은 따르지 않음(네이버 40·80자 기준 유지).
- 2026-12-31: Google Analytics 4 추가(사용자 결정 — 쿠키 씀, 동의 배너 없음). `siteConfig.gaMeasurementId` 가 있으면 `BaseLayout` 이 실제 도메인(`jiwon-seok.com`)에서만 gtag 를 불러온다(로컬·PR 미리보기 제외). Google 신호·광고 개인 최적화 끔, 애드센스 설정과 Cloudflare Web Analytics 는 그대로. 개인정보처리방침에 항목 추가(시행일 12/31).
- 2026-12-23: SEO·GEO 점검 후속 — ① 작성자 JSON-LD 에 `sameAs`(GitHub)와 글 머리 작성자 링크 ② 메뉴·목록 이동 링크에 끝 `/`(없으면 307) ③ 글이 1편뿐인 태그 쪽은 `noindex, follow` + 사이트맵 제외(`src/lib/sitemap-tags.mjs`, 2편이 되면 저절로 다시 들어감). 효과(색인·인용)는 측정하지 않음.
- 2026-12-23: 대기열 043·045·047~050 원고 재검토 — 기록·코드와 다른 문장 수정(실험 편수, `:has()` 예시 위치, 대표번호 마스킹 예외, 확인하지 않은 원인 설명, tarball 도구 이름, 경과 일수). 발행 전이라 `updatedDate` 없음.
- 2026-12-23: 글 예약 — 대기열 043~050 8편(배포에서만 난 Children.only·설정 목록 마크업·애드센스 거절 대응·기본 템플릿 전역 CSS·배포 전 설치 점검·전화번호와 사업자번호 입력·발행 글 사실 점검·컴포넌트 비교 오판). 근거는 BestOW UI·블로그의 코드와 기록. 큐 글을 `posts/` 에 잠깐 복사해 check·lint·format:check·build 통과, 글 속 내부 링크 깨짐 0, 복사본 삭제.
- 2026-12-23: 시리즈 없던 발행 글 13편과 초안 2편(`hello-world`·`signals-reactivity`)을 흐름별 시리즈 셋으로 묶음(사용자 선택) — `자바스크립트 다시 보기` 6편(+초안 1), `요즘 CSS와 브라우저` 4편, `블로그 만들고 운영하기` 3편(+초안 1). 순서는 `seriesOrder` 없이 발행일순, 프론트매터 `series` 만 더해 `updatedDate` 는 그대로. check·lint·format:check·build 통과, 빌드된 시리즈 쪽 편수 확인. 브라우저(axe·가로 넘침) 점검은 안 함(화면 코드 변경 없음).
- 2026-12-20: 구조화 데이터의 작성자 정보(`src/lib/author.ts`) — 글의 `author`·`publisher` 를 같은 `Person`(`@id`·`url` = `/about/`)으로(발행자는 `Organization` 에서 바꿈), `/about/` 에 `ProfilePage` 추가. GEO 점검 도구의 지적을 계기로 — 검색·AI 인용 효과는 기대하지 않음.
- 2026-12-20: HSTS 헤더 추가(`public/_headers`, `max-age=31536000` — 하위 도메인·preload 없음). 보안 점검에서 헤더 4개가 없다고 나온 가운데 HSTS 만 넣기로(사용자 결정). 배포 뒤 응답 헤더 확인함.
- 2026-12-13: 예약 대기열 036–042 추가(12/21–12/27 발행 예정, BestOW UI 만들기) — 한글 조합 중 Enter(`isComposing`·keyCode 229), 주민등록번호 입력(두 칸·포커스 안 넘김·붙여넣기·검증 숫자 안 봄), Radix 없는 Switch·NativeSelect 번들, E2E 바깥 요청 감시, 1인 오픈소스 보안 점검, 모바일 E2E innerWidth 함정, 파일럿 2회(버그 4·빈칸 13). 후보 8개 중 "AI 코딩 도구 규칙 파일"은 효과를 잰 기록이 없고 GEO 글 2편과 겹쳐 뺌. 근거: BestOW 소스·테스트·커밋·ROADMAP·HISTORY·PILOT-FINDINGS·점검 보고서·CI annotation(공개 API). BestOW 를 scratchpad 에 복제해 다시 잼(원래 작업 폴더는 건드리지 않음): IME 가드를 끄면 CDP E2E 가 `국민은행국` 으로 실패, Firefox 157 에서 `ClipboardEvent` 생성자의 clipboardData 가 빈 값(Chrome 정상), size-limit(Radix Switch 1.4.1 단독 4.07 kB · BestOW Switch 1.43 · 폼 세트 Select 판 29.9 / NativeSelect 판 4.09), Switch 두 줄을 바꾸면 "바깥 form" 테스트 실패(onChange 0번·onClick 2번), 운영 파비콘 요청(Chrome 1·Firefox 2, 설정으로 0), `page.route` 켜면 "모든 쪽" 테스트가 느려짐(로컬은 30초 넘김 재현 안 됨 — 글에 적음), DNSSEC DS·`ad`·CAA·null MX·SPF·DMARC·security.txt·인증서·uptime 15개 정상, uptime 예약 실행 26일 42번(하루 1~2번), Pixel 7 에뮬레이션에서 넘치면 innerWidth 가 600 으로 늘어남(iPhone 15·데스크톱은 그대로), 모바일 E2E 20 통과, Stepper min-height 빼면 52px, SkipLink 그림자 넣으면 픽셀 255 → 251. 외부 원문: MDN keydown, 개인정보 보호법 제24조의2·주민등록법 시행규칙 제2조(law.go.kr, 시스템 Chrome 으로 읽음), 행정안전부 2020-05-25 입법예고(korea.kr), WCAG 3.2.2, RFC 9116, Playwright `page.route` 문서. `posts/` 에 복사해 check·lint·format:check·build 통과, 복사본·dist 삭제.
- 2026-12-13: 예약 대기열 033–035 추가(12/18–12/20 발행 예정, 시리즈 없음 — 이 블로그 자체 작업 기록) — 본문 웹폰트를 빌드 뒤 쓰인 글자·굵기만 남기기(`web-platform`), 고정 머리글과 `scroll-padding-top`·WCAG 2.4.11(`accessibility`), GitHub Actions 예약 실행 지연·하루 두 편 방지·60일 비활성(`search-blog`). 근거: 소스·커밋(e4564aa·0d218b6·e9c5800)·SPEC 기록. 다시 잰 것: 오늘 빌드 글꼴 630.5 → 137.0 kB(글자 1,024·한글 819, 글자만 줄이면 188.5 kB), Chrome(Playwright)에서 scroll-padding 있음/없음/scroll-margin 같이 둠 × 390·1440(소제목 72·0·152px, 80·0·160px, Shift+Tab 가림 0·3·0, 0·5·0 — "본문으로 건너뛰기"는 제외), Daily post 실행 99번(예약 97번)의 `created_at`(중앙값 7–9월 3시간 19분·11–12월 6시간 37분 늦음, 최대 20시간 26분, 12/3 UTC 예약 실행 없음·KST 12/2 발행 없음, 9/14–11/14 실행 없음 = 7/15 마지막 커밋 + 60일). 외부 원문 확인: WCAG 2.4.11 이해 문서(C43·F110), MDN scroll-padding-top·scroll-margin-top, GitHub 문서 schedule 항목(docs 저장소 원본). WebKit 측정은 못 함(글에 Chrome 만이라고 적음). 한 문단에 `~` 가 둘이면 Prettier 가 `~~` 로 바꿔 범위를 "부터 … 까지"로 씀. `posts/` 에 복사해 check·lint·format:check·build 통과, 복사본·dist 삭제.
- 2026-12-12: velog 에는 요약판만 올리기로(사용자 결정). 근거: 서치어드바이저 수집 기록(09-14부터 12-12까지)에서 우리 쪽 수집 완료 20건(11-22 3·11-26 14·12-10 2·12-11 1)·제한 0인데 색인된 쪽 0, 같은 글의 velog 판은 네이버에서 검색됨 → 같은 글 전문이 velog 에도 있어 네이버가 velog 쪽을 원본으로 고른다고 봄(가설 — 12-10 에 정리한 "아직 색인 전" 가능성도 남음). blog-velog 스킬 `velog_body.py` 기본 출력을 도입부(첫 `##` 앞, 최대 약 1,200자)·`##` 제목 목록·전체 글 링크로 바꾸고 전문은 `--full`(스킬 평가 요약판 검사 0/3 → 3/3). velog 12-13 글(geo-ai-answer-check)부터 적용, 12-12 까지 올린 글은 전문 그대로. 2·3주 뒤 요약판 글이 네이버에 jiwon-seok.com 주소로 잡히는지 확인.
- 2026-12-10: 머리글 고정(sticky) — 늘 위에 붙고(`sticky top-0 z-30`, 배경 흰색·다크 neutral-950), 휴대폰은 위아래 여백을 줄여 53px(sm 이상 69px 그대로). 소제목 `scroll-mt-20` 을 지우고 `html` 의 `scroll-padding-top`(4.5rem·sm 5rem) 한 곳으로 — 소제목 이동·Tab 포커스가 머리글에 가리지 않게(WCAG 2.4.11), 둘을 같이 두면 여백이 더해짐. 사이드바 목차(top 6rem)는 그대로 겹치지 않음. 스크롤에 따른 주소창 해시 바꾸기는 하지 않기로(주소 복사 때 절 주소가 나가고 Safari replaceState 제한, 소제목 링크가 이미 있음). ADS.md 앵커 광고 위쪽 배치 시 머리글 겹침 확인 추가. 확인: 320·390·1440 에서 스크롤 뒤 머리글 top 0, 소제목 4개로 이동 시 머리글 아래, 글 끝에서 Shift+Tab 40번 포커스 가림 0, axe 위반 0(홈·2쪽·주제 쪽·태그·소개·글 2·검색·시리즈 × 1440·390 × 라이트·다크), 가로 넘침 0(320·390).
- 2026-12-10: 네이버 "검색이 전혀 안 됨" 점검 — 네이버 웹 검색 `site:jiwon-seok.com`·`jiwon-seok`·글 제목 검색에 우리 쪽 0건(같은 날 `site:bestow-ui.com` 은 여러 쪽 나옴 — bestow-ui 는 GitHub Pages, 우리는 Cloudflare). `check-site.py`(Yeti UA, 사이트맵 86쪽): robots·301·404·파비콘·소유 확인 meta·제목·설명·canonical 정상, 경고는 설명이 같은 태그 쪽 2쌍·`og/default.png` 공유 50쪽(둘 다 12/10 에 할 일 없음으로 판단한 것). 코드 쪽 원인은 찾지 못함. 남은 의심: Cloudflare 봇 차단(Bot Fight Mode·AI 봇 차단·WAF)이 네이버 IP 의 실제 Yeti 를 막는지 — 이 환경 curl 은 네이버 IP 가 아니라 가를 수 없음. 사용자 확인(같은 날): Cloudflare Security › Analytics › Events 에 Yeti 차단·챌린지 0건, 서치어드바이저 웹 페이지 수집 요청 성공 → 차단이 아니라 네이버가 아직 색인하지 않은 것으로 판단. 1월 초 다시(ROADMAP).
- 2026-12-10: 첫 화면 주제별 길잡이(설계 `docs/superpowers/specs/2026-12-10-home-topics-design.md`). 글마다 필수 프론트매터 `topic`(다섯 주제, `src/lib/topics.mjs`) — 발행 36·초안 2·대기열 8편 배정(사용자 확인 표), `check-meta.mjs` 가 대기열까지 검사(없거나 목록 밖이면 `pnpm check` 실패). 주제 쪽 `/topics/<slug>/`(제목 "웹 접근성 주제 모아 보기" — 태그 쪽과 다름, 설명은 한 줄 설명 + 편수 39~45자, 글 0편 주제는 쪽·카드 없음 — korean-ui 를 잠깐 초안으로 바꿔 확인). 첫 화면: h1 을 소개 문장으로(① `<title>` 은 그대로), 시리즈 구역 대신 머리 줄 링크(②), "주제별로 보기"·"최근 글" 소제목에 대표색 왼쪽 선(③), 주제 카드 5개(최근 2편·모두 보기, 휴대폰 1열·sm 2열). 글 카드 메타 한 줄 — 시리즈 배지 `BestOW UI 만들기 · N`(시리즈 쪽 순번과 같음)·날짜·N분·태그(④). 소개 쪽 주제 5줄(주제 쪽 링크). 리뷰 반영: `publish-next.mjs` 가 옮기기 전에 `checkTopic` — 없거나 목록 밖이면 exit 1(배포 빌드를 깨는 커밋을 만들지 않음, 임시 폴더로 없음·오타·정상 3경우 확인). 글 카드 메타 구분점 `·` 은 항목 앞 `::before`(읽지 않게 대체 글자 `''`) + 안쪽 줄 `-ml-4`·바깥 `overflow-x: clip` 으로 줄 첫머리 점을 가려, 줄바꿈될 때 줄 끝에 점이 홀로 남지 않게(320·390·1440 × 홈·2쪽·태그·주제 쪽 123장 카드, 줄바꿈 68곳 확인). `TOPIC_SLUGS` 타입을 `TOPICS` 에서 끌어오게(주제를 더하면 스키마·`post.data.topic` 타입도 따라옴 — 6번째 주제를 더한 사본을 tsc 로 확인), 주제 카드 상자의 hover 테두리 뺌(카드 전체는 링크가 아니라 링크에만 hover). 확인: axe 위반 0(홈·2쪽·주제 쪽 2·태그 react·소개 × 1440·390 × 라이트·다크), 가로 넘침 0(320·390), 390 에서 "최근 글" 소제목 1320px(화면 1.56장, 주제 구역 1.24장).
- 2026-12-10: 태그 한국어 이름·편수 — 화면용 이름표 `tagLabels`(24개, 제품·도구 이름 13개는 영어 그대로, 사용자 확인 표). `/tags/` 알약에 한국어 이름 + 작은 `#tag` + 편수, 설명은 글이 많은 주제 셋으로. 태그 쪽 h1 은 한국어 이름 아래 `#tag · N편`, 제목 "웹 접근성 글 모음 (#accessibility)"(전엔 `#accessibility`) — 편수는 제목에 넣지 않음(글이 늘 때마다 제목이 바뀌지 않게), 이름에 태그 낱말 조각이 있으면 `#tag` 를 빼 반복 없앰(seo·geo·ai·kwcag·web-api). 설명은 최근 글 제목(전엔 "<tag> 태그의 글 모음" 으로 쪽마다 거의 같음), 글 목록이 다른데 겹치면 첫 글 제목(ai·geo). korean-seo 점검: 37쪽 제목 40자 이내(최대 40)·설명 80자 이내(최대 66)·필드 안 낱말 반복 0(`check-meta.mjs` 의 `repeatedWords`)·제목 37개 모두 다름. 설명이 같은 두 쌍(astro·view-transitions, color·oklch)은 담은 글이 같은 한 편이라 그대로. 주소·글 태그 값은 그대로. axe 위반 0(태그 목록·accessibility·react·kwcag × 1440·390 × 라이트·다크), 가로 넘침 0(320·390).
- 2026-12-10: 좁은 화면 로고 한 줄·글 끝 링크 복사. ① 320px 에서 로고가 두 줄이던 것(원래 그랬음) — 로고 `whitespace-nowrap`, 375px 미만에선 머리글 RSS 아이콘을 뺌(`siteConfig.nav` 의 `hideOnNarrow` — 바닥글에 RSS 링크 있음)·메뉴 간격 0. 360px(흔한 안드로이드 폭)에서 로고와 메뉴가 붙던 것까지 고려해 기준을 375 로. 머리글 높이 69px 고정 확인(320·360·374·375·390, 홈·태그·글). ② 글 끝 `ShareLink` — 터치 화면이고 `navigator.share` 가 있으면 "공유하기"(기기 공유 창), 아니면 "링크 복사"(클립보드). 주소는 canonical(실제 사이트 주소), 결과는 `role="status"` 로 알리고 3초 뒤 지움, 공유 창을 닫은 것(AbortError)은 조용히 끝. 외부 스크립트 없음(개인정보처리방침 그대로). axe 위반 0(글·태그 × 1440·390 × 라이트·다크, giscus 칸 제외), 가로 넘침 0.
- 2026-12-10: 편의성 2차 점검(글자 크기·줄 길이·CLS·쪽 디자인·라이브 광고) 뒤 작은 것 셋 반영. ① 머리글 메뉴에 지금 쪽 표시 — `aria-current="page"` + 진한 글자·옅은 바탕(홈은 `/`·목록 `/N/` 만, 404 의 빌드 경로 `/404` 는 뺌, 글 쪽은 어느 메뉴도 아님). ② 테마 저장값은 시스템 설정과 다르게 고른 때만 — 시스템과 같은 쪽으로 돌아오면 `localStorage.theme` 을 지워 다시 시스템을 따르고, 저장값이 없으면 쪽을 연 채로 시스템이 바뀌어도 따라감(giscus 도 `html.dark` 를 보고 함께). ③ ADS.md 승인 뒤 순서에 "앵커 광고가 아래 버튼(목차·맨 위로)을 가리는지 확인" — 지금 라이브 광고 칸은 `unfilled`(심사 중). 확인: 11쪽 메뉴 표시, 테마 8단계 시나리오, axe 위반 0(태그·검색·홈 × 1440·390 × 라이트·다크), 가로 넘침 0(320·390). 2차 점검에서 문제없던 것: 본문 16px·줄 간격 1.75·한 줄 약 40자(모바일 22자), 실제 스크롤 CLS 0. 320px 에서 로고가 두 줄이 되는 것은 원래 그랬음(라이브도 같음) — ROADMAP.
- 2026-12-10: 모바일 글 중간 목차(`MobileToc`, xl 미만) — 글 머리 목차가 화면 밖으로 나가면 오른쪽 아래(맨 위로 버튼 왼쪽)에 "목차" 버튼, 누르면 아래에서 올라오는 목차(`<dialog>` showModal — 포커스 가두기·Esc·바깥 누르면 닫힘, 닫으면 포커스가 버튼으로). 지금 읽는 절 `aria-current="location"` 강조·포커스, 링크를 누르면 닫고 그 절로. 사이드바 목차의 `data-toc-link` 는 쓰지 않음(강조 스크립트 겹침 방지), 움직임 줄이기면 올라오는 애니메이션 없음. 확인: 390(터치)·320·1024 에서 버튼 보임·1440 에선 안 보임, 열기·Esc·바깥·닫기·링크 이동(절 위치 80px), axe 위반 0(열린 상태 라이트·다크, 1440 라이트·다크 — 1440 은 giscus 칸 제외), 가로 넘침 0(320·390, 열린 상태 포함).
- 2026-12-10: Search Console 실적 확인(11/20–12/7, 웹, 사이트 전체, 내보내기 12/10) — 노출 288·클릭 7. 하루 노출 11/20–29 11.8 → 11/30–12/3 24.5 → **12/4–7 18.0**(17·8·27·20, 클릭 0). kwcag-automated-testing 은 이 기간 40 — 12/6 기록상 12/2·12/3 만 29(3+26)라 12/4–7 은 많아야 11, **12/3 급증은 이어지지 않았다**(쪽 필터로 받은 날짜별 값은 아님). kwcag 를 빼고 보던 하루 약 17 과 12/4–7 의 18 이 비슷 — 사이트 기본 노출이 그 수준으로 자리잡은 것으로 보임. 노출 많은 쪽: business-number-checksum 51(5.0위, 여전히 클릭 0)·kwcag 40·agreement-checkbox-a11y 31·sms-otp-autofill-react 27(클릭 2)·signals-reactivity 17. 한국어 검색어 "서치 어드바이저" 2(55.5위)가 새로 보임, "고대비 뜻" 1 — 나머지 드러난 검색어는 영어(signal effect 9·kwcag 2.2 4 등, 합 29 — 나머지 노출은 가려짐). `/series/BestOW UI 만들기/` 클릭 1. 판단·제목 손질은 1월 재확인 뒤(ROADMAP).
- 2026-12-10: 편의성 점검 남은 것 반영 — 404 쪽에 홈·검색·태그·시리즈 길잡이와 최근 글 5편(전엔 "홈으로" 하나), `/series/` 에 최근 편 제목·날짜(전엔 이름·편수), 시리즈 쪽 위에 "최근 편 · N번째" 링크(26편을 1편부터만 보여 줌). axe 위반 0(세 쪽 × 1440·390 × 라이트·다크), 404 상태 유지, 가로 넘침 0(320·390).
- 2026-12-10: 사용 편의성 점검(390·1440, 11쪽) 뒤 1~3순위 반영. ① 맨 위로 버튼(`BackToTop` — 모든 쪽, 화면 한 장 넘게 내리면 오른쪽 아래, 누르면 포커스를 로고로, 움직임 줄이기면 바로 이동). 부드러운 스크롤도 움직임 줄이기에서 끔(`html` 의 `scroll-smooth` 클래스 → `prefers-reduced-motion: no-preference` 안으로). ② 검색어를 주소에(`/search/?q=…` — 들어오면 바로 검색, 칠 때 `replaceState`, 비우면 `q` 지움, 입력칸에 커서) — 결과에서 글로 갔다 뒤로 와도 결과 유지 확인. ③ 소제목 링크(PostLayout 스크립트가 h2·h3 글자를 `#id` 링크로 감쌈 — id 는 Astro 가 사용자 rehype 플러그인 뒤에 붙여 빌드 때 못 씀. "#" 표시는 CSS, 터치 화면은 늘·마우스는 가리킬 때). 원래 있던 대비 위반 2곳도 고침: 시리즈 쪽 편 번호·목록 2쪽부터 "· N페이지"(`text-neutral-400` 2.58:1 → `text-neutral-600 dark:text-neutral-400`). axe 위반 0(글·검색·시리즈·2쪽 × 1440·390 × 라이트·다크) — 다크 글 쪽 giscus 안 `color-contrast` 2건은 라이브에서도 똑같이 나오고 화면은 정상(iframe 배경을 axe 가 흰색으로 계산). 가로 넘침 0(320·390). 남은 점검 항목은 ROADMAP.
- 2026-12-10: 글 상세 시리즈 목차 접기 — `BestOW UI 만들기` 가 24편(대기열 포함 34편)이 되어 글 상단 목차가 본문을 한참 밀어냈다. `SeriesNav` 를 시리즈 이름·"N편 / 전체 M편" 한 줄 + 접힌 "목차 보기"(`<details>`, JS 없음)로 바꿈. axe 위반 0(1440·390 × 라이트·다크, 펼친 상태), 가로 넘침 0(320·390).
- 2026-12-06: 네이버 점검 — `check-site.py`(korean-seo 0.5.1, Yeti UA)로 사이트맵 74쪽: robots·301(`http://www` 2번)·404·파비콘·제목·설명·canonical·OG 정상, 경고 2건은 할 일 없음(`/series/` 목록 본문 91자, `og/default.png` 를 태그·목록 42쪽이 공유 — 글 32편은 각자 이미지). 서치어드바이저 새 https 등록: `sitemap-index.xml`·`rss.xml` 11/20 제출 확인(옛 http 등록에만 있을까 의심했으나 아님), `sitemap-0.xml` 12/6 추가 제출(사용자). 네이버 화면엔 마지막 수집일이 없어 읽혔는지는 모름. 콘텐츠 노출/클릭은 여전히 "정보가 없습니다" — 12/9 다시(ROADMAP), 옛 http 등록은 그대로.
- 2026-12-06: Google Search Console 사이트맵이 7/20 이후 다시 읽히지 않고 있었다 — `sitemap-index.xml` 마지막으로 읽은 날짜 2026-07-20·발견된 쪽 0·읽은 하위 사이트맵 없음(그래서 색인 보고서의 "제출된 모든 페이지" 가 비활성). 운영 사이트맵은 정상(Googlebot UA 로 인덱스·`sitemap-0.xml`·robots 모두 200·`application/xml`, xmllint 통과, 주소 74). 7월에 무엇이 실패했는지는 확인 못 함. `sitemap-0.xml` 직접 제출·`sitemap-index.xml` 다시 제출(사용자) → 같은 날 둘 다 12/6 에 읽힘, 인덱스의 "읽은 사이트맵" 에 `sitemap-0.xml` 성공·URL 74(인덱스 위 요약 칸의 "발견된 총 페이지 수" 는 0 으로 남음 — 하위 표가 기준). 그동안 색인은 링크로만(색인 65/74, 발견됨·크롤링됨 사유에 글 없음 — 크롤링됨은 `rss.xml` 하나, 피드라 정상). 노출이 적은 원인은 색인이 아니라 검색어 범위·외부 링크로 본다.
- 2026-12-06: Search Console 실적 다시 확인(지난 28일 11/6–12/3, 웹, 내보내기 12/6) — 노출 258·클릭 11(12/1: 168·8). 하루 노출 11/2–19 2.8 → 11/20–29 11.8 → 11/30–12/3 24.5(12/3 하루 43). 쪽: kwcag-automated-testing 5 → 34 — 이 쪽만 걸러 3개월을 받아 보니 11/20 제목 변경·11/23 보강 뒤에도 하루 0~1 이다가 **12/3 하루 26**(12/2 3), 검색어는 kwcag 2.2 3 외 31 노출이 가려짐 → 제목 효과가 아니라 하루치 급증, 원인 모름. 12/3 사이트 노출 43 중 26 이 이 쪽이라 이 쪽을 빼면 11/30–12/3 하루 노출은 약 17·business-number-checksum 48(여전히 클릭 0)·agreement-checkbox-a11y 30·sms-otp-autofill-react 24. 제목을 바꾼 다른 옛 글(css-has·inp·structured-clone·immutable)은 그대로거나 줄었다(13·10·5·6). 처음 보인 한국어 검색어는 "고대비 뜻" 1(65위)뿐 — 나머지는 영어. 28일 창이 4일 밀려 쪽별 비교는 대략이고, 새 글 색인과 겹쳐 제목 효과는 여전히 가를 수 없다. `claude-code-seo-skill` 글에 수치를 넣는 것은 1월 재확인 뒤로(ROADMAP).
- 2026-12-01: IndexNow 결과를 annotation 으로 — `scripts/indexnow.mjs` 가 GitHub Actions 에서(`GITHUB_ACTIONS=true`) 성공하면 `::notice::`(엔드포인트별 응답 코드·주소), 실패(200·202 아닌 응답, 쪽·키 파일이 기다리는 시간 안에 안 열림, 주소·키 오류)하면 `::warning::` 을 남긴다. 값의 `%`·줄바꿈은 워크플로 명령 규칙대로 이스케이프. exit 1 과 워크플로의 `continue-on-error` 는 그대로(발행을 막지 않음). 이유: 단계 결론은 실패해도 success 로 보이고 로그는 로그인해야 열려, 12/1 마무리 때 사용자가 로그를 붙여야 했다 — annotation 은 공개 API 로 읽힌다. 로컬 실행 출력은 그대로. `fetch` 를 가짜로 바꿔 확인: 로컬 annotation 없음, 성공 notice(200·202), 네이버 403 → warning·exit 1, 쪽 404 → warning·exit 1, 응답에 줄바꿈·% → `%0A`·`%25`.
- 2026-12-01: IndexNow 끝 — 12/1 예약 발행(손으로 돌린 Daily post, run 46605347079)의 "Notify IndexNow" 로그(사용자 전달): 키 파일·`/posts/claude-code-seo-skill/` 열림 → 네이버 200, api.indexnow.org 200(11/25 첫 제출의 202 키 확인 대기가 풀림). 이 단계는 `continue-on-error: true` 라 스크립트가 실패(exit 1)해도 API 의 단계 결론이 success 로 보이고, 결과는 로그 줄에만 남아 Actions 로그(로그인 필요)를 봐야 확인할 수 있다. ROADMAP 항목은 HISTORY 로.
- 2026-12-08: 예약 대기열 025–032 추가(12/10–12/17 발행 예정, BestOW UI 시리즈) — E2E 간헐 실패(hydration 전 클릭·닫힘 애니메이션·테마 전환 중 axe), 선택 토큰(fallbackVar 로 minor 에서 미리 켜고 2.0 에 기본값), 커스텀 입력과 form.reset(useFormReset·제어 모드·계약 테스트), PR 성능 측정(Event Timing·main 번갈아·gzip 없는 측정 서버 함정), AlertDialog(처음 포커스·바깥 클릭·Promise, 거짓 통과 테스트 둘), as prop 다형성 타입(오버로드 두 개로 1.x 호환), CSS 의 vanilla-extract 디버그 주석(33.1 → 9.2 kB), TimeSlotPicker(투명 radio 덮기·이름 공백). 근거: BestOW 소스·커밋·ROADMAP·HISTORY·MIGRATION-2.0·perf README·PR #60 CI 성능 코멘트. 다시 잰 것: CSS 후처리 유무(brotli 42.3 / 11.9 kB), react-hook-form 7.90 의 reset() 이 form.reset() 을 부르는 조건(값 없이 + register 한 요소, 임시 테스트 — 옛 Switch 동작은 최종 값을 덮지 않아 "덮어쓴다" 는 쓰지 않음). 예시 코드는 실제 소스(줄이면 표시). 링크는 이미 나간 글만(032 → radix-radiogroup-native-radio·forced-colors-mode). 032 는 react 배포일(12/17)과 같은 날 오후에 나간다 — 버전 PR 을 그날 오전에 머지. `posts/` 에 복사해 check·lint·format:check·build 통과, 복사본·dist 삭제.
- 2026-12-01: 예약 발행 하루 한 편 보장 — 12/1 예약 실행이 17시가 넘도록 돌지 않아(마지막 11/30, 대기 중 실행 0) 손으로 Run workflow 를 누르려다, 늦은 예약 실행이 또 돌면 같은 날 다음 글까지 나가는 것을 확인(고치기 전 스크립트를 복사본에서 두 번 돌려 017·018 이 모두 2026-12-01 로 발행됨). `scripts/publish-next.mjs` 가 `posts/` 의 frontmatter `pubDate`(따옴표 있어도)가 오늘(KST)인 글이 있으면 exit 0 으로 건너뛰고, 워크플로는 기존대로 변경 없음 → 커밋 건너뜀. 복사본에서 확인: 첫 실행 발행, 같은 날 두 번째 건너뜀, 따옴표 pubDate 건너뜀, 다음 날(오늘 글 없음) 발행, 빈 대기열 무동작. 손으로 쓴 글을 오늘 날짜로 올린 날도 대기열 글은 다음 날로 밀린다(의도). CLAUDE.md·content-queue/README.md 에 적음.
- 2026-12-01: Search Console 실적 확인(지난 28일, 데이터 11/29 까지, 웹) — 노출 168·클릭 8(11/20 기록 60·3). 하루 노출 11/2–19 평균 2.8 → 11/20–29 평균 11.8 — 11/20 제목·설명 손질과 BestOW 글(11/15~) 색인이 겹쳐 원인을 가를 수 없다. 노출 쪽: business-number-checksum 39(5.1위, 클릭 0)·signals-reactivity 20(클릭 3)·agreement-checkbox-a11y 19(4.6위)·sms-otp-autofill-react 16·css-has 13·inp-core-web-vitals 12 — BestOW 글 12편이 노출됨. 드러난 검색어 6개는 모두 영어 용어(signal effect 10·fid inp·structuredclone·css has 각 3·abortcontroller 2·react signal 1, 합 22 — 나머지 146 노출은 검색어가 가려짐), 제목에 넣은 한국어 검색어는 아직 안 보임. 나라 한국 128·미국 13, 데스크톱 85·모바일 81. `http://` 주소 1개(abortcontroller)가 남아 있으나 301 확인 — 할 일 없음. 제목은 바꾸지 않고 1월 초 다시 본다(ROADMAP).
- 2026-12-01: 예약 대기열 020–024 추가(12/4–12/8 발행 예정, BestOW UI 시리즈) — 변경 기록 쪽(changesets CHANGELOG + git 태그 날짜·얕은 clone 함정), 문서 쪽별 OG 이미지(빌드된 h1 을 Chrome 으로 찍기 + E2E), IndexNow 로 바뀐 쪽만 알리기(사이트맵 lastmod 비교), 서치 콘솔 첫 3주(노출·검색어·색인·Cloudflare 표본 47건), GEO 첫 측정(AI 3곳 × 질문 5개). 근거: BestOW 소스·ROADMAP·실행 기록, 12/1 Search Console·Cloudflare API·AI 공유 링크(시스템 Chrome 으로 읽음), 외부 문서는 원문 확인(네이버 콘텐츠 마크업 og:image 조건·indexnow.org 문서·FAQ·구글 sitemap·byline dates·Cloudflare sampling). 예시 코드는 실제 소스에서 줄임(표시함). 뒤 글 → 앞 글 링크만(024 → 023·design-system-docs-seo-geo). `posts/` 에 복사해 check(43편 통과)·lint·format:check·build 통과, 복사본·dist 삭제.
- 2026-11-26: 사이트 내부 검색 쪽 `/search/` 를 검색 대상에서 뺌 — korean-seo `check-site.py` 점검에서 본문 76자(검색창만, JS 로 그림)로 잡힘. 사이트맵 `filter`(astro.config)로 빼고, BaseLayout `noindex` prop → `<meta name="robots" content="noindex, follow">`(search.astro 만). robots.txt 로는 막지 않는다(막으면 noindex 를 못 읽음). 주소에 검색어가 붙지 않아 중복 쪽 문제는 없었다. 빌드 결과 사이트맵 56쪽(글 23쪽 lastmod 그대로), robots meta 는 `/search/` 한 쪽에만.
- 2026-11-26: 사이트맵 `<lastmod>` — 글 쪽(`/posts/<id>/`)에만 `updatedDate ?? pubDate`(`src/lib/sitemap-lastmod.mjs`, astro.config `sitemap({ serialize })`). 목록·태그·소개 쪽은 달지 않음(빌드 날짜를 달면 구글이 lastmod 를 무시). 구글은 IndexNow 를 쓰지 않아 고친 글을 사이트맵만으로 알 수 없었다(11/25 보강 10편을 URL 검사로 손으로 요청). astro.config 에서는 astro:content 를 못 써 글 파일 frontmatter 를 직접 읽고, 날짜를 못 읽으면 빌드 실패. 빌드 결과 57쪽 중 글 23쪽 모두 lastmod = 글 쪽 JSON-LD `dateModified`·`<time>` 과 같은 값(`2026-11-21T00:00:00.000Z` 형식), 목록 쪽 lastmod 0.
- 2026-11-25: IndexNow — 새 글 주소를 검색 엔진에 바로 알림(색인 보장 아님). 키 파일 `public/98a1af9fcf71704a5a83646e64a4ed3a.txt`(공개 값), `scripts/indexnow.mjs`(우리 도메인 주소만, 키 파일·각 주소가 200 이 될 때까지 최대 10분 기다린 뒤 네이버 `searchadvisor.naver.com/indexnow` 와 공용 `api.indexnow.org/indexnow` 에 POST, 200·202 성공·그 밖 실패, `--dry-run`). `daily-post.yml` 은 push 뒤 새로 생긴 글 파일에서 주소를 뽑아 알리고(`continue-on-error` — 알림 실패가 발행을 막지 않음), 손으로 알리는 `indexnow.yml`(workflow_dispatch, 주소 입력). 프로토콜·엔드포인트는 indexnow.org 문서·FAQ 로 확인(네이버 가이드는 이 환경에서 열리지 않음 — 네이버 엔드포인트는 IndexNow FAQ 기준). 로컬 시험: 주소 없음·다른 호스트·안 열리는 쪽은 실패, 미리보기 대상 dry-run 성공, 복제 저장소에서 발행 뒤 주소 뽑기 확인. 첫 실제 제출(수동 워크플로 run 45561591609, 11/25 보강한 10편): 키 파일·10개 쪽 모두 200 확인 뒤 네이버 **200**, api.indexnow.org **202**(키 확인 대기 — 첫 제출에 흔한 응답).
- 2026-11-25: 옛 주소 `astro-blog.dev-bestow.workers.dev` 끄기를 설정 파일로 — 11/17 대시보드에서 껐지만 11/25 확인 때 200 으로 사이트 전체가 열려 있었다(배포 때 다시 켜짐, canonical·사이트맵은 본 도메인이라 피해는 제한적). `wrangler.jsonc` 에 `"workers_dev": false`(사용자 승인, CLAUDE.md 지뢰 항목에 예외로 적음). `preview_urls` 는 적지 않음 — Cloudflare 문서상 생략하면 기존 버전 미리보기 설정을 바꾸지 않고, 브랜치·PR 미리보기는 별도 기능. `wrangler deploy --dry-run`(4.168.0) 경고 없이 통과. 배포(62e4861) 뒤 workers.dev `/`·글 쪽 404(error 1042), 본 도메인 200 확인.
- 2026-11-25: 본문 표 가로 넘침 — 빌드 때 `src/lib/rehype-table-wrap.mjs`(astro.config `markdown.rehypePlugins`, MDX 도 이어받음)가 모든 `<table>` 을 `<div class="table-wrap">`(`overflow-x: auto`)로 감싼다. 실제로 넘치는 상자에만 `PostLayout` 스크립트가 `tabindex=0`·`role=region`·`aria-label="표 N (가로로 스크롤)"` 을 붙이고, 상자와 표를 `ResizeObserver` 로 함께 봐서 폭이 바뀌거나 웹폰트가 늦게 와 표 폭이 줄면 다시 뗀다(처음엔 상자만 봐서 대체 글꼴 때 붙은 tabindex 가 남았음 — 글꼴 1.5초 지연으로 재현·확인). `business-number-checksum`(320px 에서 453px)·`screen-reader-live-region-timing`(346px) 쪽 넘침 0, 전체 글 320·390px 쪽 넘침 0. Tab 으로 상자 포커스·→ 키로 149px 스크롤, 1440px 에서는 tabindex 없음. axe(WCAG + best-practice) 위반 0 — 이름이 같으면 `landmark-unique` 이 나와 번호를 붙임. RSS 본문에도 같은 상자가 들어간다(스타일 없으면 그냥 div).
- 2026-11-25: 댓글 칸 "불러오는 중" 안내의 `GitHub Discussions` 링크에 늘 밑줄(`underline underline-offset-2`) — 문장 속 링크가 색으로만 구분돼 axe `link-in-text-block`(WCAG 1.4.1)이 모든 글에서 1건씩 나오던 것. giscus 를 막아 안내가 보이는 상태로 글 4편 × 1440·390 × 라이트·다크 axe 위반 0. 다른 `hover:underline` 링크(푸터·목록으로 등)는 문장 밖에 따로 놓여 해당 없음.
- 2026-11-25: 쪽 전환(문서 간 View Transitions) 켜기 + AdSense 대응 4단계. `global.css` 에 `@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }`, 머리글 `.site-header` 에 `view-transition-name`(본문만 페이드). JS 0, CSS 126바이트. Playwright 로 `pagereveal` 의 `viewTransition` 확인 — Chrome 158·WebKit 27.2 전환 있음(기본 250ms, root·site-header 두 묶음), 동작 줄이기면 없음. Firefox 는 설치된 Playwright 빌드가 실행되지 않아 못 봄(MDN BCD: 문서 간 전환 preview). 다크 모드로 옮겨도 새 쪽 첫 표시 때 이미 dark, 첫 Tab 은 건너뛰기 링크. 첫 화면·글·소개 1440·390 × 라이트·다크 axe 위반 없음(기존 댓글 안내 링크 제외), 320px 넘침 0. 글 `2026-view-transitions-baseline` 을 트렌드 요약에서 적용 후기로 다시 씀(제목·설명 그대로, 외부 트렌드 기사 인용 삭제, 중복 이름 `InvalidStateError` 확인, `updatedDate` 2026-11-25).
- 2026-11-25: AdSense 대응 3단계 — 7월 글 5편에 직접 돌린 실험 결과를 더함(`updatedDate` 2026-11-25, 제목·설명 그대로, 환경 Apple M1·Node 22.23.4·Chrome 158·React 19.3.1). `abortcontroller`: 끊는 방법별 에러 이름(timeout·any 는 `TimeoutError`, `abort(reason)` 은 reason) — 글의 `name === 'AbortError'` 검사로는 타임아웃을 못 거른다는 것과 `signal.aborted` 패턴, 리스너 일괄 해제 3 → 0회, 이미 abort 된 signal 은 등록 안 됨. `structured-clone`: JSON 가능 데이터에서 **structuredClone 이 JSON 왕복보다 느림**(Node 약 1.2~~1.3배, Chrome 약 1.5~~1.8배) — 마무리 규칙을 "JSON 은 쓰지 마라" 에서 고침, 기존 결과 주석 확인. `event-loop-microtasks`: 마이크로태스크로 쪼갠 500ms 작업도 프레임 0·클릭은 작업 뒤(setTimeout 은 29~~30 프레임), **nextTick 이 ES 모듈 최상위에서는 Promise 뒤**(글의 "항상 먼저" 를 고침), "6년차" 삭제. `inp-core-web-vitals`: 300ms 핸들러 304~~320ms → 양보 1번 16ms 이하, 하지만 그 사이 두 번째 클릭 200~224ms, 30ms 씩 나누면 16ms 이하, "6년차" 삭제. `immutable-array-methods`: `prev.sort()` 는 다시 그리지 않다가 다른 상태가 바뀔 때 정렬된 채 나타남, 모듈 상수까지 바뀜. 글끼리 링크 추가. 320·390·1440px 가로 넘침 0(표를 좁게 다시 짬), axe 는 기존 댓글 안내 링크 1건뿐.
- 2026-11-25: AdSense 대응 2단계 — 7월 글 4편에 BestOW UI 실제 사례·직접 확인한 결과를 더함(`updatedDate` 2026-11-25, 제목·설명은 그대로). `css-has`: NativeSelect 의 `:has(option[value=""]:checked)` 와 `:invalid`(required 있을 때만) 비교(Chrome 158·Playwright). `container-queries`: Storybook 앱 뼈대 스토리가 창 크기와 상관없이 휴대폰 폭을 그리려고 `@container` 를 쓰는 이유. `typescript-satisfies`: 모호하던 `a.timeuot` 주석을 tsc 5.9.3 결과로 확정, 토큰 `darkShadow` 의 `as const satisfies` 키 검사(오류 코드 확인), "6년차" 문구 삭제. `closures-memory-leaks`: **"약 200MB" 를 재측정값 +38.1 MB 로 바로잡음**(Node 22.23.4, `--expose-gc`, 3회 같음) + 측정 코드·`useSystemTheme` 구독 해제 예. 글끼리 링크(css-has↔container-queries, closures→abortcontroller). 320·390px 가로 넘침 0. axe 는 네 글 모두 댓글 칸 "불러오는 중" 안내의 `GitHub Discussions` 링크 하나(`link-in-text-block`)만 — 손대지 않은 글에도 있는 기존 문제.
- 2026-11-25: AdSense 거절("가치가 별로 없는 콘텐츠") 대응 1단계 — 7월 짧은 글 12편을 검토해 2편은 내리고 10편은 보강하기로(판단표는 대화 기록). `hello-world`·`signals-reactivity` 를 `draft: true` 로, 옛 주소는 `public/_redirects`(Cloudflare 정적 자산 리디렉션)로 `/about/` 에 301.
- 2026-11-23: BestOW 글 21편 사실 확인(코드·설정·숫자를 저장소와 대조, 사업자번호 통계·OKLCH 대비·초성 검색 표는 빌드된 함수로 다시 계산, 구글 파비콘 형식은 원문 확인) — 틀린 내용은 없었고 4편 보강: `kwcag-automated-testing`(스토리 약 260 → 약 340개), `sms-otp-autofill-react`(WebOTP 는 컴포넌트에 없고 앱에서 붙인다), `css-layer-design-system-tailwind`(`!important` 는 레이어 순서가 뒤집힌다 — BestOW 는 reduced-motion 의 `animation: none` 에만 씀), 예약 `017`(SKILL.md 126줄은 0.5.0 기준). 발행 3편 `updatedDate` 2026-11-23. velog 원고도 같게 고침.
- 2026-11-23: 발행 글 `design-system-docs-seo-geo.md` 보강(`updatedDate` 2026-11-23) — 글을 쓴 뒤 BestOW UI 에서 바뀐 세 가지: Storybook `iframe.html` 이 Search Console "표준 없는 중복 페이지"로 잡혀 `noindex, indexifembedded` 를 넣은 일(추가 문단 + 코드), 첫 화면 JSON-LD 에 `WebSite`(사이트 이름), 날짜 문단 — 지금은 `fetch-depth: 0` 이지만 글이 데이터 파일 하나에 모여 있어 git 날짜로는 쪽별 수정일을 알 수 없어 상수로 둔 이유. velog 원고도 같게 고침.
- 2026-11-22: 예약 글 2편 추가(BestOW UI 만들기) — `018-korean-choseong-search.md`(한글 초성 검색: 음절 분해 588·28, 조합 중인 마지막 글자 규칙, korean-utils `hangul.ts` 코드·테스트 표 — 예시는 빌드된 함수로 확인)와 `019-solo-github-flow-ruleset.md`(1인 개발 GitHub Flow: ruleset JSON·적용 스크립트, 워크플로 push 권한·필수 검사 이름 함정, 015 글 링크). velog 용으로 먼저 쓴 원고를 블로그에도 올림. 제목 27·39자, 설명 55·75자, 대기열 11·12번째라 2026-12-02·12-03 무렵 발행.
- 2026-11-22: OG 이미지 한글 줄바꿈 — satori 기본 줄바꿈이 한글 음절 사이("7분/을")에서 끊었고, `wordBreak: 'keep-all'` 도 숫자와 한글 사이("7/분을")에서 끊어서(satori 0.26 이 Intl.Segmenter 낱말 단위로 나눔), `src/lib/og.ts` 의 제목·설명을 공백으로 나눈 낱말 flex 항목 + `flex-wrap` 으로(본문 keep-all 과 같은 결과). `lineClamp` 말줄임은 빠지고 `maxHeight` 로 자름 — 제목 40·설명 80자(check-meta)는 제목 2줄·설명 2줄 안에 들어감을 긴 글 8편(제목 40자 4편·설명 80자 4편, 대기열 포함)으로 확인. 기존 글의 OG 이미지도 모두 다시 만들어짐(SNS 미리보기는 각 서비스 캐시가 지나야 바뀜).
- 2026-11-22: 예약 글 2편(BestOW UI 만들기) — `016-naver-search-advisor-site-audit.md`(네이버 웹마스터 가이드 54문서·구글 44쪽으로 bestow-ui.com 을 대조해 고친 7가지: 파비콘 절대 경로·PNG, playground noindex, 이동 경로 "홈", Storybook 제목·설명, `WebSite` JSON-LD)와 `017-claude-code-seo-skill.md`(korean-seo 스킬 구조·스크립트·스킬 없이/있이 평가 30/54 → 54/54). 구글 파비콘 형식(SVG 없음)은 원문을 다시 확인(2026-11-22). 016 은 017 을 링크하지 않고(하루 먼저 나가 404 가 되므로) 017 이 016 을 링크. 대기열 9·10번째라 2026-11-30·12-01 무렵 발행.
- 2026-11-22: 예약 글 `content-queue/015-github-actions-ci-speed.md`(BestOW UI 만들기) — BestOW UI CI 를 7분에서 약 4.3분으로 줄인 기록(job 분리·Playwright 이미지·샤딩, workers 늘리기가 효과 없던 이유, upload-artifact 숨김 폴더로 기준 이미지가 지워진 버그). 숫자는 모두 실행 로그 값. 제목 40·설명 72자, 대기열 8번째(008~014 뒤)라 2026-11-29 무렵 발행.
- 2026-11-20: 파비콘을 PNG 로 — 구글 파비콘 형식 목록에 SVG 가 없음(korean-seo 스킬 검사). `scripts/generate-favicons.mjs`(sharp)가 `public/favicon.svg` 에서 `favicon-96.png`(96×96, `<link rel="icon">` 하나·절대 주소)와 루트 `favicon.ico`(32·48px PNG 를 담은 ICO)를 만든다. sharp 는 `ui-monospace` 를 못 찾아 "D" 가 고딕체로 그려진다(브라우저 SVG 와 글꼴만 조금 다름). `favicon.svg` 는 원본으로 남김.
- 2026-11-20: 네이버 서치어드바이저에 사이트를 `https://jiwon-seok.com` 으로 새로 등록(기존 등록이 `http://` 였음 — 네이버는 scheme 이 다르면 다른 사이트, "HTTPS 사이트로 등록 바랍니다" 대상). 소유 확인은 기존 meta 값 그대로(`siteConfig.verification.naver`). 사이트맵(`sitemap-index.xml`)·RSS(`rss.xml`)는 이미 제출돼 있어 그대로(네이버가 주기적으로 다시 읽음), 제목·설명을 바꾼 15편 + `/2/` 웹 페이지 수집 요청(사용자). 옛 http 등록은 새 리포트가 쌓인 뒤 삭제.
- 2026-11-20: 제목·설명 길이 검사 `scripts/check-meta.mjs` 를 `pnpm check` 에(로컬 검증·CI). 발행 글과 대기열(컬렉션 밖이라 스키마로 못 잡음)을 함께 보고 제목 40·설명 80자 초과·빈 값·제목=설명이면 실패, 낱말 반복은 경고(조사까지 세는 단순 방식이라 비교 문장과 키워드 반복을 못 가림 — container-queries 설명 "미디어 쿼리는 … 컨테이너 쿼리는" 이 경고로 남음). 처음 돌려 sms-otp 제목의 "입력" 반복(같은 날 오전에 바꾼 제목)을 찾아 "React 6칸 인증번호 입력 — 문자 자동 채우기 붙이기" 로. 43자 시험 글로 실패하는 것 확인. 스키마 `.max()` 는 대기열을 못 잡아 쓰지 않음(SPEC 5장 변경 없음).
- 2026-11-20: 발행 글 길이 맞추기 — 제목이 넘던 2편(view-transitions 51 → 31자 "View Transitions 로 MPA가 다시 빨라진다", SEO 글 47 → 38자 "Storybook 문서가 검색에 안 잡힐 때 — 디자인 시스템 SEO")은 제목·설명, 설명만 넘던 5편(abortcontroller·약관·event-loop·커서·signals)은 설명만 80자 안으로(제목은 잦은 변경을 피해 그대로). 목록 `/2/` 에 고유 설명. 빌드 결과 51쪽 모두 제목 40·설명 80자 이내, 중복 제목·설명 0, h1 1개.
- 2026-11-20: RSS 에 본문 전체(`content:encoded`) — 네이버 "RSS 및 사이트맵 제출" 권장. `rss.xml.ts` 가 Astro Container(`experimental_AstroContainer`)로 글 쪽과 같은 HTML(Shiki 포함)을 그리고, `utils/rss.ts` `absolutizeUrls` 가 본문의 사이트 상대 주소를 절대 주소로(피드에서만, 글 쪽은 그대로 — 006 임시 복사본으로 확인). 피드 19편 337 kB(제한 10MB), XML 파싱 정상. 파비콘·RSS `<link>` 를 절대 주소로(네이버 "파비콘": href 절대 경로, SVG 32×32).
- 2026-11-20: 대기열 007~~014 제목·설명을 검색 노출 기준으로 — 제목 41~~56 → 32~~40자, 설명 145~~207 → 68~80자. 검색어(고대비 모드·@layer·화살표 키·트리 셰이킹·서버 컴포넌트·다크 모드 깜빡임·React 18·19·npm 토큰 없이 배포)를 앞쪽에, 숫자·이름은 본문과 대조(40 kB·네이티브 radio·useSyncExternalStore 등). 임시 복사본으로 check·build, 8편 모두 title·description·h1 1개 확인. 대기열 항목은 끝.
- 2026-11-20: 대기열 006 제목·설명을 검색 노출 기준으로 — 제목 47 → 39자("스크린리더가 aria-live 알림을 안 읽을 때 — 원인과 고치는 법"), 설명 145 → 80자(두 원인·네 사례, 본문과 대조). 임시 복사본으로 check·build, 제목·설명·h1 확인.
- 2026-11-20: 네이버 서치어드바이저 웹마스터 가이드 54쪽 전체 검토 → 운영 사이트 51쪽을 Yeti UA 로 점검(robots·301·404·사이트맵·canonical·OG·alt 정상). 남은 일(RSS 본문 전체·파비콘 절대 주소·대기열 9편과 발행 글 9편 길이·IndexNow·길이 검사)을 ROADMAP 에, 글 쓸 때 지킬 검색 노출 기준을 CLAUDE.md "글 쓰는 법" 에.
- 2026-11-20: 검색 노출 개선 — 방문 통계(Web Analytics 7일: 사람 방문 32, 그중 약 26 은 운영자 본인 macOS 27, 외부 유입은 velog 4·baidu 1)·Search Console(28일 노출 60·클릭 3·평균 7위, 잡힌 검색어는 7월 글 영어 용어뿐)을 보고 8편의 `title`·`description` 에 한국어 검색어(깊은 복사·부모 선택자·INP FID 차이·유효성 검사·웹 접근성·명도 대비·문자 자동 채우기 등)를 넣고 네이버 권장 길이(제목 40·설명 80자) 안으로. 본문 사실과 대조(200ms·toSpliced·형제 선택·TS 코드). `BaseLayout` 은 "제목 · 사이트 이름" 이 40자를 넘으면 사이트 이름을 뺀다. `updatedDate` 는 본문이 그대로라 올리지 않음.
- 2026-11-18: 발행 글 17편 사실 점검 후 12편 수정(`updatedDate` 추가) — view-transitions 같은 문서 전환 Firefox 133→144(MDN BCD)·Angular zoneless 시점·사이트 JS 설명·의견 글 출처를 MDN 으로, satisfies 의 `as` 설명(tsc 로 확인), css-has 의 `:has()` 없는 예시, closures 예시(Node 22 실측), INP 기준값·scroll, structuredClone 주석, groupBy 지원, 약관 글 "다섯 번"·버튼 기준(WCAG 2.4.6), OTP 예시에 이름·"줄인 코드", KWCAG 글 hover 대비 발견 경위, hello-world 배포 방식 덧붙임. BestOW UI 글 수치·코드는 원본·재계산과 일치.
- 2026-11-17: 대기열 004~014 사실 검토(BestOW UI 코드·기록, Google·React·Context7·npm 공식 문서, Next.js 16.4.6 실제 빌드) — 004 JSON-LD 설명의 `<` 가 `<` 로 잘못 적힌 것·Article 권장 속성에 `headline` 추가, 006 "4건 안 들림" → 3건 + 개선 후보 1건(10-23 수정)으로, 007 Playwright forced-colors "Chromium 뿐" 을 확인한 범위로, 014 "pnpm 10 은 OIDC 미지원" 단정을 우리 환경(10.34.7) 경험으로 낮추고 승인 만료 메시지 추가. 나머지 수치·코드는 원본과 일치.
- 2026-11-17: 글 예약 — 대기열 004(디자인 시스템 문서 SEO·GEO) + 005~~014(BestOW UI 만들기 10편: 커서 유지·스크린리더 알림 타이밍·고대비·CSS @layer·네이티브 라디오·트리 셰이킹·서버 컴포넌트·다크 모드·React 18/19·npm Trusted Publishing)가 11/18~~11/28 매일 1편. 사실·코드는 BestOW UI 저장소의 코드·기록과 대조. 네이버 서치어드바이저에 `/rss.xml` 제출(사용자), AdSense 는 "검토 중"(사용자 확인).
- 2026-11-17: 도메인 정리(Cloudflare 설정, 사용자) — 옛 workers.dev 주소 끄기, `www` → 루트 301, Always Use HTTPS, SPF `-all`·DMARC `reject`. 모든 주소가 `https://jiwon-seok.com` 으로 모이는 것을 확인. 메일을 쓰게 되면 SPF·DMARC 부터 바꾼다.
- 2026-11-17: ROADMAP 정리 — 남은 일만(광고 심사·옛 workers.dev 주소 끄기·DNS 정리·조회수 표시·i18n·이미지 파이프라인), 끝난 항목 상세는 `docs/ROADMAP-HISTORY.md` 로. 커스텀 도메인·애널리틱스 수집은 이미 끝나 있어 완료로 옮김. 개인정보처리방침에 실제로 쓰는 Cloudflare Web Analytics 항목 추가(시행일 11/17).
- 2026-11-17: CLAUDE.md 정리 — BestOW UI 작업 규칙 중 맞는 것(한국어 답변·커밋은 사용자·gitmoji 추천·검증 전부 통과·브라우저 점검·접근성 기준·글은 확인한 것만) 추가, 옛 문구(workers.dev·`gh api`·"매일 09:00 발행") 정리. 검증 중 `pnpm format:check` 가 md 7개로 실패하던 것을 발견(CI 는 main push 에서 안 돎) — `pnpm format` 이 글 속 코드 블록까지 바꿔서 `.prettierrc.json` 에 md·mdx `embeddedLanguageFormatting: off` 를 두고 서식만 정리(글 5편 빌드 HTML 이 정리 전과 동일함을 비교).
- 2026-11-17: 댓글 칸 "불러오는 중" 안내(giscus 는 지연 로딩이라 제목 아래가 비어 보였음) — giscus.app 메시지를 받으면 지우고, 막혀서 안 뜨면 남아 GitHub Discussions 링크를 준다. 글 목록·글 머리의 태그 링크 누름 영역 20 → 28px(WCAG 2.5.8, `py-1 -my-1` 로 줄 간격은 그대로 — 한 줄이라 겹치지 않음). axe 위반 0.
- 2026-11-17: 글 끝 이동·추천. 시리즈 글은 이전·다음 편, 아닌 글은 발행일 기준 이전·다음 글(`getAdjacentPosts`), 그 아래 "함께 읽으면 좋은 글" 3편(`getRelatedPosts` — 태그가 많이 겹치는 순, 겹치는 태그가 없으면 넣지 않음, 바로 위 이전·다음 글은 뺌, pagefind 제외). BestOW UI 관련 글 5편 + 대기열 004 를 시리즈 `BestOW UI 만들기` 로 묶고, 첫 화면 "최근 글" 위에 2편 이상인 시리즈 카드. 태그·시리즈 쪽 제목 한국어. axe 위반 0(데스크톱 라이트·모바일 다크).
- 2026-11-17: 소개 쪽 `/about/`(하는 일·주제·BestOW UI·연락 — 공개 GitHub 프로필과 블로그 Discussions 만, 이메일·실명은 넣지 않음). 머리글 "소개"(모바일은 숨김 — 넣으면 390px 에서 로고가 두 줄), 바닥글에 소개·GitHub·RSS·개인정보처리방침. 첫 화면 소개·meta description 을 다루는 주제가 드러나게(`siteConfig.description`). `.prose h1` 스타일(소개·개인정보처리방침의 h1 이 본문 크기였음). axe 위반 0, 320~390px 가로 넘침 0.
- 2026-11-17: 본문 글꼴 경량화. 쪽마다 받던 `PretendardVariable.subset.woff2`(상용 2,780자·전 굵기) 630 kB 가 전송량의 2/3 → 빌드 뒤 `scripts/subset-dist-font.mjs` 가 dist 의 모든 HTML·XML 에 쓰인 글자(+ASCII·기호, 현재 853자·한글 661)와 굵기 400~~700 만 남겨 116 kB 로(`@font-face` font-weight 400 700). 줄인 파일은 내용 해시로 이름을 새로 짓고 CSS 참조를 바꾼다(Astro 해시는 원본 기준이라 글자가 늘어도 이름이 같아 옛 캐시가 쓰임). 글꼴·참조를 못 찾으면 빌드 실패. 동적 서브셋(92조각)은 쪽당 370~~505 kB·여러 쪽이면 822 kB 라 택하지 않음. 쪽의 모든 글자가 새 글꼴에 있는지 대조(빠진 ⌊⌋·이모지는 원래 글꼴에도 없음). 블로그 자체 전송량 쪽당 약 640 → 130 kB.
- 2026-11-17: 가독성·접근성 점검(라이브 32화면 axe·스크린샷) 반영. 본문 전체 `word-break: keep-all`(한글이 "붙이/기" 처럼 낱말 가운데서 끊기던 문제 — 전엔 표에만), 머리글 메뉴 한국어(홈·태그·시리즈·검색), 첫 화면의 중복 바로가기 링크 줄 제거, "본문으로 건너뛰기" 링크 + `<main id="main">`, 검색 입력 `aria-label`(Pagefind 는 title 만), 404 에 h1, 페이지 이동 비활성 글자 대비(neutral-500/dark:neutral-400), Shiki 고대비 테마(`github-*-high-contrast` — 기본 테마는 주석 등 대비 4.5:1 미만). 글 5편의 옛 `dev-bestow.github.io/BestOW-UI` 링크를 `bestow-ui.com` 으로(인증번호·약관·사업자번호 글은 새 컴포넌트 문서 쪽으로). 재점검 axe 위반 0·가로 넘침 0. 남은 것: 본문 글꼴 631 kB 경량화, About 쪽, 이전·다음 글.
- 2026-11-17: 글 두 편(kwcag-automated-testing, oklch-contrast-theme)의 BestOW UI Storybook 링크를 `/BestOW-UI/?path=` → `/BestOW-UI/storybook/?path=` 로 수정. 문서 사이트 첫 화면이 소개 페이지로 바뀌어 옛 링크로는 해당 문서가 열리지 않았음.
- 2026-11-15: 광고 준비(수익화). `siteConfig.ads`(AdSense 게시자 ID·광고 단위, 카카오 애드핏 단위 — 비어 있으면 아무것도 그리지 않음), 글 끝 `AdSlot.astro`(댓글 위, CLS 막는 최소 높이, pagefind 제외), head 의 AdSense 소유 확인 메타·스크립트, `/ads.txt`(`src/pages/ads.txt.ts`), 개인정보처리방침 `/privacy/` + 푸터 링크. 신청 순서는 `docs/ADS.md`.
- 2026-10-23: 본문 표 스타일 추가(`global.css` `.prose table`). Tailwind preflight 가 테두리·여백을 지워 표가 글자만 늘어서 보이던 문제 — 칸 테두리(neutral-300/700)·안쪽 여백·머리줄 배경(neutral-100/800, 줄바꿈 없음)·짝수 줄 배경, 한글 `keep-all` + `overflow-wrap: break-word`(anywhere 는 칸 최소 폭을 한 글자로 줄여 "항/목/수" 로 끊김). 마크다운 `---:` 정렬은 인라인 style 이라 그대로 적용. 라이트·다크·375px 스크린샷 확인(가로 스크롤 없음), `check`·`build`·lint·format 통과.
- 2026-07-06: 글 목록 카드(`PostCard`) 메타 행 반응형화. 모바일에서 발행일과 태그를 세로 스택(`flex-col gap-1`), `sm`+에서 기존처럼 한 줄(`sm:flex-row sm:items-center sm:gap-3`). 브라우저 실측(375px 줄바꿈·1024px 한 줄) 및 `check`/`build` 통과.
- 2026-07-06: 예약 발행(매일 1편) 자동화. `content-queue/`(콘텐츠 컬렉션 밖 → 대기 글은 빌드 미포함)에 미리 쓴 글을 쌓아두면 `scripts/publish-next.mjs`가 파일명 오름차순으로 다음 1편을 `src/content/posts/`로 이동(선행 `NN-` 접두어는 slug에서 제거, `pubDate`는 발행일 KST로 자동 갱신, 파일명 충돌·프론트매터 부재 시 중단). `.github/workflows/daily-post.yml`이 매일 00:00 UTC(=09:00 KST) 크론+`workflow_dispatch`로 실행→변경 있으면 `github-actions[bot]`이 main에 commit&push→Cloudflare 자동 배포. 큐가 비면 무커밋. 로컬 실측(빈 큐 무동작·발행 시 접두어 제거+pubDate 갱신+큐 제거). 기존 `ci.yml`은 main push 제외라 충돌 없음.
- 2026-07-06: 검색엔진 소유확인 메타 배선. `siteConfig.verification.{naver,google}` 필드 추가, `BaseLayout` `<head>`에 값이 있을 때만 렌더(빈 값 미출력 안전장치). 네이버 서치어드바이저 인증코드 채움(google은 GSC 도메인 속성=DNS TXT로 인증했으므로 공란). GSC: 도메인 속성 DNS TXT 인증 완료 + `sitemap-index.xml` 제출 완료. build로 홈 head 렌더 검증.
- 2026-07-06: 커스텀 도메인 전환 `jiwon-seok.com`(Cloudflare Registrar, apex). Cloudflare Worker에 커스텀 도메인 연결 + 예전 `*.workers.dev` 라우트 비활성(중복 콘텐츠 방지). `SITE_URL`을 `src/config.ts`·`astro.config.mjs` 두 곳에서 교체(`wrangler.jsonc`엔 URL 필드 없음—dashboard 커스텀 도메인 방식이라 무변경, 지뢰 회피). canonical·OG·사이트맵·RSS·robots·JSON-LD가 전부 새 도메인 기준으로 자동 재생성됨을 build로 확인. CLAUDE.md·SPEC 라이브 URL 갱신. 후속: GSC(도메인 속성/DNS 인증)·네이버 서치어드바이저 등록 예정.
- 2026-07-06: 디자인·UX 개선 D1–D6 일괄 반영(ROADMAP 디자인 섹션). **D1** 본문 웹폰트 self-host — Pretendard Variable을 상용 글자로 서브셋한 단일 woff2(0.63MB, 전 weight)를 `@font-face`+`@theme --font-sans`로 전 페이지 적용(생성 `scripts/subset-body-font.mjs`, 원본 devDep `pretendard`; 희귀 음절은 시스템 폰트 폴백→두부 0). OG용 `Pretendard-*.subset.woff`(정적 400/700)와는 별개. **D2** 브랜드 accent 토큰화 — `--accent`(인디고, 라이트#4f46e5/다크#818cf8)+Tailwind `@theme --color-accent`로 `text-accent` 통일, 순정 blue-600/blue-400 및 `dark:` 변형 전면 제거(Pagefind primary 포함). **D3** sticky 사이드바 TOC — xl+에서 `.toc-floating`을 본문 우측 여백에 `fixed`(TOC 인스턴스 1개 유지, 하이라이트는 `[data-toc-link].is-active`). **D4** 홈 히어로(1페이지 사이트 소개, 목록 heading h2 강등). **D5** 헤더 반응형(config `hideOnMobile`/`icon` 플래그, Home 모바일 숨김·Search/RSS 아이콘화) + 전역 `:focus-visible` accent 링. **D6** 코드블록 언어 라벨+복사 버튼(shiki transformer `data-language` + `PostLayout` 클라이언트 스크립트). `pnpm check` 0/0/0·lint 0·format clean, 라이트/다크·데스크톱/모바일 브라우저 육안 검증. 지뢰: 본문 폰트 `PretendardVariable.subset.woff2`도 삭제 금지(CLAUDE.md 갱신).
- 2026-07-06: 글 추가 "MPA가 다시 빨라진다 — View Transitions와 '적게 보내기'의 귀환"(`posts/2026-view-transitions-baseline.md`). 2026 프론트엔드 이슈(View Transitions Baseline·RSC·Signals) 정리, 블로그 스택 철학과 연결. 겸사겸사 `search.astro`의 `<link is:inline>` 타입 에러(`ts(2322)`) 수정 — `<link>`엔 `is:inline`이 불필요(정적 `/pagefind/*` 경로는 미변환), 제거해 `pnpm check` 0 errors 복구. build로 글 산출·검색 CSS 경로 유지 확인.
- 2026-07-06: heroImage/OG 정책 확정(ROADMAP 기술부채 B). OG는 생성 PNG로 통일, heroImage는 본문 상단 표시 전용(코드 변경 없음, 정책 문서화). 5장에 정책 명시.
- 2026-07-06: OG 폰트 서브셋(ROADMAP 기술부채 A). Pretendard OTF(3.15MB)를 현대 한글 음절 전체+라틴/자모/구두점만 남긴 서브셋 WOFF(1.7MB, -44%)로 교체, satori가 WOFF 직접 로드. 원본 OTF는 커밋 제외(`.gitignore`), 재생성 `scripts/subset-fonts.mjs`. `src/lib/og.ts`가 `Pretendard-*.subset.woff` 참조. CLAUDE.md 지뢰 노트도 갱신(OTF→WOFF). 프로덕션 OG 육안 검증(두부 0).
- 2026-07-06: giscus 댓글 활성화(ROADMAP P2-6 완료). `siteConfig.giscus`에 `repoId`(R_kgDOTOsu_A)·`categoryId`(DIC_kwDOTOsu_M4DAmFs, `Announcements`) 채움, `inputPosition: bottom`. 브라우저 실측으로 iframe 로드·댓글 표시·다크↔라이트 테마 동기화 확인. (config 값을 비우면 inert 가드로 자동 비활성 — 안전장치 유지)
- 2026-07-06: giscus 댓글 스캐폴딩(ROADMAP P2-6). `Comments.astro`(`siteConfig.giscus` config 기반, `PostLayout` 하단, 다크모드 `MutationObserver` 테마 동기화, `pathname` 매핑, ko, lazy). `repoId`/`categoryId` 미설정 시 프로덕션 렌더 안 함(inert 가드)·개발 모드 안내만.
- 2026-07-06: 시리즈/연재 그룹핑 추가(ROADMAP P2-7). 스키마에 `series`/`seriesOrder`(5장 선행 갱신). `utils/posts.ts`에 `getAllSeries`/`getSeriesPosts`/`getSeriesContext`(정렬 seriesOrder↑→pubDate↑). `/series`·`/series/[name]` 페이지, `SeriesNav` 컴포넌트(글 상단 목차·현재 편 강조·pagefind 제외)+하단 이전/다음 편, nav에 Series. 시리즈 URL은 태그와 동일하게 원본 이름(공백·한글 인코딩). 임시 3편으로 실측 후 원복(빈 상태 확인).
- 2026-07-06: Pagefind 정적 검색 추가(ROADMAP P2-5). `build`에 `pagefind --site dist` 체이닝. `PostLayout` article에 `data-pagefind-body`(글만 인덱싱)·TOC엔 `data-pagefind-ignore`, 프론트매터 `description`을 제목 하단 subtitle로 렌더해 인덱싱 포함. `/search` 페이지(Pagefind Default UI, 한글 번역·다크모드 변수), nav에 Search. 인덱스 = 제목+본문+태그+설명. 브라우저 실측(한글 접두 부분일치·설명 매칭·콘솔 에러 0). 한계: 한글 stemming 미지원, `astro dev`에선 검색 비활성(빌드 후 `preview` 필요).
- 2026-07-06: JSON-LD 구조화 데이터 추가(ROADMAP P1-4). `BaseLayout`에 `jsonLd` prop(`<`→`<` 이스케이프 + `is:inline`으로 안전 주입). 홈(`/`)은 `WebSite`, 글 상세는 `PostLayout`에서 `BlogPosting`(headline·description·datePublished·dateModified·author·publisher·image(생성 OG)·mainEntityOfPage·keywords·inLanguage). 그 외 website 페이지엔 미출력(중복 방지). 빌드 산출물 home=1/post=1/tags=0 및 JSON 유효성 검증.
- 2026-07-06: robots.txt 추가(ROADMAP P1-3). `src/pages/robots.txt.ts`에서 `siteConfig.url` 기반 동적 생성(도메인 변경 자동 반영). `User-agent: * / Allow: /` + `Sitemap: …/sitemap-index.xml`(절대 URL). `dist/robots.txt` 산출 확인.
- 2026-07-06: GitHub Actions CI 도입(ROADMAP P1-2). `.github/workflows/ci.yml` — 단일 `verify` 잡에서 `pnpm/action-setup`(packageManager의 pnpm 10)+`setup-node`(`.nvmrc`=22, pnpm 캐시) → `install --frozen-lockfile` → `check`/`lint`/`format:check`/`build`. 트리거 `pull_request`+`push`(main 제외; main은 Cloudflare 담당), `concurrency`로 중복 실행 취소. 타입 오류 주입 시 `pnpm check` exit 1로 게이트 red 동작 로컬 확인.
- 2026-07-06: ESLint + Prettier 도입(ROADMAP P1-1). flat config `eslint.config.js`(`eslint/config`의 `defineConfig`+`typescript-eslint`+`eslint-plugin-astro` recommended), `.prettierrc.json`(singleQuote·printWidth 100·trailingComma all·`prettier-plugin-astro`), `.prettierignore` 추가. `package.json`에 `lint`/`lint:fix`/`format`/`format:check` 스크립트. 전체 소스 포맷·린트 통과, `astro check` 0 errors, build 성공. (`readingTimeMinutes`의 정규식 불필요 이스케이프 `\-` 정리)
- 2026-07-06: 페이지네이션 구현(M2 완결). `src/pages/[...page].astro`에서 Astro `paginate()`로 page 1=`/`, 이후 `/2`,`/3` 생성(pageSize=`siteConfig.postsPerPage`=10). `Pagination.astro`(이전/다음/카운터, 1페이지면 숨김) 추가. 임시 글 2개+pageSize 1로 다중 페이지 생성·네비 검증 후 원복.
- 2026-07-06: v1 스펙 확정 (Cloudflare Pages / 미니멀 UI / 순수 Astro).
- 2026-07-06: M1 스캐폴딩 완료. Astro 7 + Tailwind v4 + MDX + Content Collections(glob loader) 구성. 목록/상세/태그/RSS/사이트맵/다크모드/OG메타/404 페이지 구현, `astro check` 0 errors, `pnpm build` 성공.
- 2026-07-06: M4 배포 연결 완료. Cloudflare Git 연동, main push 시 자동 재배포 검증(~84초). 배포 URL을 workers.dev 도메인으로 확정하고 canonical/OG/RSS/sitemap 전부 반영. `.nvmrc`(22)·`packageManager` 고정.
- 2026-07-06: Lighthouse 측정 및 접근성 수정. muted 텍스트 대비(neutral-500 on dark = 4.17)가 WCAG AA 미달 → neutral-600/dark:neutral-400로 상향. 재측정 결과 Accessibility·SEO·Best Practices·Agentic 100/0-failed, 성능 LCP 130ms·CLS 0.00·TTFB 58ms. M4 완료.
- 2026-07-06: 배포 실패 수정. wrangler가 wrangler 설정 부재 시 `astro add cloudflare` 어댑터를 자동 주입 → workerd 프리렌더에서 `node:fs` 없음으로 OG 빌드 실패. 정적 assets 배포용 `wrangler.jsonc`(assets.directory=./dist, main 없음)를 추가해 자동설정을 차단, 플레인 static 산출물을 그대로 배포하도록 고정.
- 2026-07-06: OG 이미지 satori 자동생성 구현(M3 완결). `src/lib/og.ts` + `src/pages/og/[...slug].png.ts`로 글별 1200x630 PNG 빌드타임 생성, 사이트 기본 OG 포함. 한글 렌더용 Pretendard(Bold/Regular) OTF 벤더링(`src/assets/fonts/`). 레이아웃이 생성 PNG 참조, og:image width/height 메타 추가, 기존 SVG placeholder 제거.
