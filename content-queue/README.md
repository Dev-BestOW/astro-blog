# content-queue — 예약 발행 대기열

여기에 미리 쓴 글(`.md`/`.mdx`)을 넣어두면, **매일 09:00 KST에 GitHub Actions가 1편씩** `src/content/posts/`로 옮겨 발행하고 push합니다(→ Cloudflare 자동 배포).

이 폴더는 Astro 콘텐츠 컬렉션 **밖**이라, 대기 중인 글은 절대 사이트에 빌드/노출되지 않습니다.

## 사용법

1. 이 폴더에 글 파일을 추가합니다. 프론트매터는 일반 글과 동일:

   ```
   ---
   title: '제목'
   description: '설명'
   tags: ['frontend']
   topic: web-platform
   ---
   본문…
   ```
   - `pubDate`는 **써도 되고 안 써도 됩니다** — 발행 시 자동으로 그날 날짜(KST)로 덮어써집니다.
   - `topic`(주제)은 **필수** — `accessibility`·`react-design-system`·`web-platform`·`korean-ui`·`search-blog` 중 하나(`src/lib/topics.mjs`). 없으면 `pnpm check` 가 대기열 글도 실패로 잡고, 발행 스크립트도 그 글을 옮기지 않고 실패합니다(Actions 의 Daily post 가 빨갛게 — 그대로 옮기면 배포 빌드가 깨짐).
   - `draft`, `heroImage`, `series` 등 나머지 프론트매터는 그대로 유지됩니다.

2. **발행 순서 = 파일명 오름차순.** 순서를 통제하려면 숫자 접두어를 씁니다:
   - `001-first-post.md`, `002-second-post.md` …
   - 선행 숫자 접두어(`001-`)는 발행 시 **URL slug에서 자동 제거**됩니다 → `/posts/first-post/`

3. 커밋해서 push하면 대기열에 등록 완료. 그날그날 하나씩 빠져나갑니다.

## 참고

- **큐가 비면** 워크플로는 아무 커밋도 하지 않고 조용히 넘어갑니다(에러 아님).
- **하루 한 편만** 나갑니다. `posts/` 에 `pubDate` 가 오늘(KST)인 글이 이미 있으면 그날은 건너뜁니다. 예약 실행이 늦어 손으로 Run workflow 를 눌렀다가 늦은 예약 실행이 또 돌아도 두 편이 나가지 않습니다. 손으로 쓴 글을 오늘 날짜로 올린 날도 대기열 글은 다음 날로 밀립니다.
- **즉시/테스트 발행**: GitHub → Actions → "Daily post" → _Run workflow_ (수동 실행).
- 프론트매터가 잘못되면 그날 사이트 빌드가 실패할 수 있습니다(라이브는 직전 배포 유지). 넣기 전에 형식을 확인하세요.
- 크론은 GitHub 부하에 따라 몇 분 지연될 수 있습니다.
- 발행 뒤 같은 워크플로가 새 글 주소를 네이버·IndexNow 에 알립니다(`scripts/indexnow.mjs`). 이미 발행한 글을 고쳤다면 Actions → "IndexNow" → _Run workflow_ 에 주소를 넣어 알립니다.
