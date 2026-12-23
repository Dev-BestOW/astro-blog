---
pubDate: 2026-12-21
title: 'GitHub Actions cron 지연 — 예약 발행 97번 실측'
description: '09:00 KST 로 맞춘 실행이 실제로는 대개 오후에 돌았습니다. 하루 두 편이 나갈 뻔한 일과 두 달 동안 멈춘 일도 정리했습니다.'
tags: ['github-actions', 'blog']
topic: search-blog
series: '블로그 만들고 운영하기'
---

이 블로그는 미리 써 둔 글을 하루 한 편씩 자동으로 발행합니다. 글을 `content-queue/` 폴더에 쌓아 두면 GitHub Actions 워크플로가 매일 한 편을 꺼내 글 폴더로 옮기고 `main` 에 push 하고, Cloudflare 가 그 push 를 받아 배포합니다.

실행 시각은 cron 으로 00:00 UTC, 곧 09:00 KST 에 맞췄습니다. 그런데 실제로 09:00 에 돈 날은 거의 없었습니다. 2026-07-07 부터 12-13 까지 남은 예약 실행 97번의 시각을 GitHub API 로 모아 봤습니다.

## 워크플로

```yaml
on:
  schedule:
    - cron: '0 0 * * *' # 00:00 UTC = 09:00 KST
  workflow_dispatch: {} # 수동 실행(테스트/즉시 발행)
```

발행 스크립트(`scripts/publish-next.mjs`)는 대기열에서 파일 이름 순으로 첫 글을 꺼내고, 프론트매터의 `pubDate` 를 **실행한 날의 KST 날짜**로 바꿔 씁니다. 바뀐 파일이 있으면 워크플로가 커밋하고 push 합니다.

## 실제로 돈 시각

실행 기록은 `actions/workflows/daily-post.yml/runs` API 의 `created_at` 으로 봤습니다. 예약 시각(00:00 UTC)에서 얼마나 늦었는지를 두 기간으로 나눠 셌습니다.

| 기간          | 예약 실행 | 가장 빠름  | 중앙값     | 가장 늦음   |
| ------------- | --------- | ---------- | ---------- | ----------- |
| 07-07 ~ 09-13 | 69번      | 1시간 34분 | 3시간 19분 | 10시간 50분 |
| 11-15 ~ 12-13 | 28번      | 0분(12초)  | 6시간 37분 | 20시간 26분 |

중앙값을 KST 로 바꾸면 7월부터 9월까지는 12시 19분, 11월부터 12월까지는 15시 37분입니다. 정시에 가깝게 돈 것은 12-04 한 번(00:00:12 UTC)뿐입니다.

[GitHub 문서](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)에는 이렇게 적혀 있습니다.

> The `schedule` event can be delayed during periods of high loads of GitHub Actions workflow runs. High load times include the start of every hour. If the load is sufficiently high enough, some queued jobs may be dropped. To decrease the chance of delay, schedule your workflow to run at a different time of the hour.

정각은 부하가 높은 때이고, 실행이 아예 빠질 수도 있다는 내용입니다. 이 블로그의 cron 은 정각(0분)입니다. 다른 분으로 옮기면 덜 늦는지는 아직 재 보지 않았습니다.

## 날짜가 하루 건너뛴 날

늦는 것보다 곤란한 것은 날짜가 넘어갈 때입니다. 12월 초 기록은 이렇습니다.

| 실행 시각(UTC)     | KST         | 결과                           |
| ------------------ | ----------- | ------------------------------ |
| 12-01 08:15 (수동) | 12-01 17:15 | 글 발행(`pubDate: 2026-12-01`) |
| 12-01 14:40 (예약) | 12-01 23:40 | 커밋 없음                      |
| 12-02 20:26 (예약) | 12-03 05:26 | 글 발행(`pubDate: 2026-12-03`) |
| 12-04 00:00 (예약) | 12-04 09:00 | 글 발행(`pubDate: 2026-12-04`) |

12-03 UTC 날짜에는 예약 실행이 하나도 없습니다. 12-02 20:26 UTC 실행이 늦게 온 12-02 몫인지, 빠진 것이 어느 날 몫인지는 기록만으로는 가릴 수 없습니다. 분명한 것은 결과입니다. 실행이 KST 12-03 새벽에 와서, **KST 12-02 에는 글이 나가지 않았습니다.** `pubDate` 를 KST 로 계산하기 때문에 날짜가 틀어지지는 않았지만 하루가 비었습니다.

## 하루 두 편이 나갈 뻔한 일

위 표의 12-01 은 사정이 있습니다. 그날은 KST 17시가 넘도록 예약 실행이 오지 않아서, 손으로 Run workflow 를 누르려 했습니다. 그러다 문제를 하나 알아챘습니다. 손으로 한 편을 낸 뒤에 늦은 예약 실행이 오면, 스크립트는 그냥 **다음 글을 또** 꺼냅니다.

먼저 저장소 복사본에서 고치기 전 스크립트를 두 번 돌려 확인했습니다. 대기열의 두 글이 모두 `pubDate: 2026-12-01` 로 발행됐습니다. 그래서 글 폴더에 `pubDate` 가 오늘(KST)인 글이 있으면 아무것도 하지 않게 고쳤습니다(줄인 코드).

```js
const today = kstToday();

const publishedToday = [];
for (const name of await readdir(POSTS_DIR)) {
  if (!/\.mdx?$/.test(name)) continue;
  const head =
    (await readFile(join(POSTS_DIR, name), 'utf8')).match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  if (head.match(/^pubDate:\s*['"]?(\d{4}-\d{2}-\d{2})/m)?.[1] === today) publishedToday.push(name);
}
if (publishedToday.length > 0) {
  console.log(
    `오늘(${today}) 이미 발행한 글이 있습니다: ${publishedToday.join(', ')} — 하루 한 편이라 건너뜀.`,
  );
  process.exit(0);
}
```

이렇게 고친 것을 push 한 뒤에 손으로 실행했습니다. 그날 밤 23:40 KST 에 온 예약 실행은 커밋 없이 끝났고, 12-01 에 나간 글은 한 편입니다.

손으로 쓴 글을 오늘 날짜로 올린 날에도 대기열 글이 다음 날로 밀립니다. 하루 한 편이라는 규칙에 맞으니 그대로 두었습니다.

## 두 달 동안 멈춘 일

실행 기록에는 09-13 다음 실행이 11-15 입니다. 그 사이 62일 동안 예약 실행이 한 번도 없었습니다. GitHub 문서의 같은 항목에 이유가 있습니다.

> In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days.

이 저장소의 7월 마지막 커밋은 07-15 에 발행 워크플로가 만든 커밋입니다. 그 뒤 대기열이 비어 워크플로는 매일 돌았지만 커밋하지 않았습니다. 07-15 에서 60일 뒤가 09-13, 마지막 예약 실행 날짜와 같습니다.

10-21·10-23·11-13 에 직접 커밋을 했지만, 그다음 날들에도 예약 실행은 없었습니다. 꺼진 워크플로는 커밋한다고 다시 켜지지 않았고, Actions 화면에서 직접 켜야 했습니다. 11월에 다시 켠 뒤 11-15 부터 매일 돌고 있습니다.

## 지금 쓰는 방법

- **오전에 안 돈 것은 대개 지연입니다.** 오후에 다시 봅니다. 저녁까지 안 오면 손으로 실행해도 됩니다. 위의 "오늘 발행한 글이 있으면 건너뛰기" 덕분에 늦은 예약 실행이 또 와도 두 편이 나가지 않습니다.
- **실행 기록은 API 로 봅니다.** 로그인 없이 `https://api.github.com/repos/<owner>/<repo>/actions/runs?per_page=3` 로 최근 실행의 시각·결과를 볼 수 있습니다.
- **대기열이 비면 두 달 안에 무언가 커밋합니다.** 그렇지 않으면 워크플로가 꺼지고, 다시 켜는 것을 잊기 쉽습니다.
- 발행 시각이 꼭 정해져야 하는 글(행사 공지 등)은 예약 발행에 맡기지 않습니다. 이 기록에서 가장 늦은 실행은 20시간 넘게 늦었습니다.
