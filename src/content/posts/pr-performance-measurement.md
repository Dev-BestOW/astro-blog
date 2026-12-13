---
pubDate: 2026-12-13
title: 'PR 마다 INP·LCP 재기 — Event Timing 측정'
description: 'CPU 4배 스로틀과 main 번갈아 재기로 상호작용 반응 시간을 잰 기록과, 압축 안 한 서버가 LCP 를 부풀린 함정입니다.'
tags: ['performance', 'playwright', 'github-actions']
topic: web-platform
series: 'BestOW UI 만들기'
draft: false
---

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 는 번들 크기를 PR 마다 재고 있었습니다. 하지만 크기가 작다고 빠른 것은 아닙니다. 5,000개짜리 목록에서 한 글자를 쳤을 때 화면이 얼마나 늦게 반응하는지는 크기 검사로 알 수 없습니다.

그래서 PR 마다 **상호작용 반응 시간**과 **페이지 로딩**을 재서 main 과 비교하는 측정을 만들었습니다. 만들면서 배운 점과, 측정 도구 자체가 값을 3배 부풀린 함정을 정리합니다.

## 무엇을 재나

구글의 Core Web Vitals 에 맞췄습니다.

- **INP**(Interaction to Next Paint): 입력부터 다음 화면이 그려질 때까지. "좋음" 은 200ms 이하
- **LCP**(Largest Contentful Paint): 가장 큰 내용이 그려지는 시간. "좋음" 은 2.5초 이하
- **CLS**(누적 레이아웃 이동), **TBT**(긴 작업이 막은 시간)

INP 는 원래 실제 사용자 기록에서 나오는 값입니다. 실험실에서는 **정해진 조작 하나**를 하고 그 반응 시간을 잽니다. 조작은 큰 목록·표·달력을 모은 측정용 페이지(`/perf`)에서 합니다. "Combobox 5,000개에서 한 글자 입력", "Table 500행 모두 선택" 같은 것입니다.

## 반응 시간은 Event Timing API 로

브라우저는 입력 이벤트마다 처리부터 다음 화면까지 걸린 시간을 `PerformanceObserver` 의 `event` 항목으로 알려 줍니다. 페이지가 열리기 전에 관찰자를 심어 둡니다(실제 코드 일부).

```js
observe(
  'event',
  (e) => {
    if (e.interactionId) perf.events.push({ id: e.interactionId, start: e.startTime, duration: e.duration });
  },
  { durationThreshold: 16 },
);
```

`interactionId` 가 같은 이벤트(예: `pointerdown`·`pointerup`·`click`)는 하나의 상호작용입니다. 그중 가장 긴 것을 그 상호작용의 값으로 봅니다. 브라우저는 16ms 미만은 보고하지 않으므로, 아무것도 안 잡히면 16 으로 적습니다.

측정 순서는 이렇습니다(실제 코드, 줄임).

```js
await page.goto(url, { waitUntil: 'load' });
await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
await interaction.prepare?.(page); // 재지 않는 준비 (칸에 포커스 등)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
const start = await page.evaluate(() => performance.now());
await interaction.act(page); // 이것 하나만 잰다
await page.waitForTimeout(1000); // 다음 화면이 그려지고 Event Timing 이 보고될 때까지
```

두 가지를 신경 썼습니다.

- **CPU 를 4배 느리게** 합니다. 개발용 Mac 에서는 거의 모든 조작이 빠르게 나와 차이가 보이지 않습니다. 중저가 휴대폰에 가까운 조건이 필요합니다. 로딩을 잴 때는 느린 모바일 네트워크(지연 150ms·1.6 Mbps)도 겁니다.
- 스로틀은 **준비가 끝난 뒤** 겁니다. 페이지 열기와 hydration 까지 느리게 하면 측정이 오래 걸리기만 하고 잴 조작과는 상관이 없습니다.

## main 과 번갈아 잰다

CI 기계는 매번 성능이 다릅니다. 어제 main 에서 잰 값과 오늘 PR 에서 잰 값을 비교하면, 차이가 코드 때문인지 기계 때문인지 알 수 없습니다.

그래서 한 job 안에서 PR 과 base(main) 를 **둘 다 빌드하고 번갈아** 잽니다. `pr → base → pr → base …` 순서로 5회씩 재고 중앙값을 씁니다. 기계가 중간에 느려져도 양쪽에 고르게 영향을 줍니다. 측정 코드는 PR 쪽 것으로 둘 다 잽니다. 측정 방법이 바뀌는 PR 이어도 같은 방법으로 비교하기 위해서입니다.

결과는 PR 에 코멘트 하나로 남기고 push 마다 고쳐 씁니다. 실제 코멘트의 일부입니다.

| 조작                                    | PR                | base   |
| --------------------------------------- | ----------------- | ------ |
| Combobox 5,000개 — 한 글자 입력(거르기) | 216 ms (−8 ms) ⚠️ | 224 ms |
| Table 500행 — 한 행 선택                | 152 ms (+24 ms)   | 128 ms |
| TimeSlotPicker 288칸 — 칸 고르기        | 144 ms            | —      |

몇 가지 정한 규칙이 있습니다.

- **보고만 하고 실패시키지 않습니다.** 실험실 값은 흔들립니다. 위 표의 PR 은 Combobox·Table 을 건드리지 않았는데도 +24ms 가 나왔습니다. 이 값으로 PR 을 막으면 아무 상관 없는 PR 이 막힙니다.
- 구글 기준을 넘으면 ⚠️, base 보다 20% 넘게 나빠지면 🔺 를 붙입니다.
- 새 컴포넌트를 더한 PR 에서는 base 에 그 요소가 없습니다. 기본 대기 시간(30초)을 기다리다 측정 전체가 늦어지지 않게 10초 만에 포기하고 "—" 로 적습니다.

## 함정: 측정 서버가 압축을 하지 않았다

처음 측정 결과에서 소개 사이트의 LCP 가 **2.74~2.96초**로, 4쪽 모두 구글 기준(2.5초)을 넘었습니다. 같은 조건에서 playground 앱은 0.75~0.82초였습니다. 정적 HTML 로 내보낸 소개 사이트가 서버 렌더링 앱보다 3배 느린 것은 이상했습니다.

원인은 측정 서버였습니다. 소개 사이트는 E2E 테스트용으로 직접 만든 작은 Node 서버로 띄우는데, 이 서버가 **파일을 압축하지 않고** 보냈습니다. 실제 배포(GitHub Pages)는 gzip 으로 보냅니다. CSS 를 실제로는 14 KB 로 받는데, 측정에서는 **104 KB** 로 받고 있었습니다. 느린 네트워크(1.6 Mbps)에서는 이 차이가 그대로 LCP 에 더해집니다. CSS 는 화면을 그리기 전에 다 받아야 하는 파일이기 때문입니다.

서버에 gzip 을 더했습니다(실제 코드, 줄임).

```js
const compress =
  /^(text\/|application\/(json|xml)|image\/svg)/.test(type) &&
  /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
response.writeHead(200, {
  'content-type': type,
  vary: 'accept-encoding',
  ...(compress && { 'content-encoding': 'gzip' }),
});
const stream = createReadStream(file);
(compress ? stream.pipe(createGzip()) : stream).pipe(response);
```

LCP 는 **0.86~1.0초**가 됐습니다. 사이트는 하나도 바꾸지 않았습니다. 측정 조건을 실제와 맞췄을 뿐입니다.

"느리다" 는 결과가 나오면 먼저 코드를 고치고 싶어집니다. 이번에는 그 전에 **측정 조건이 실제 배포와 같은지**부터 의심했어야 했습니다. 압축, 캐시, HTTP/2, CDN 처럼 배포 환경이 해 주는 일을 측정 서버가 하지 않으면 그만큼 값이 틀어집니다.

## 실제로 찾은 느린 곳

측정을 만든 날 바로 하나를 고쳤습니다. Combobox 5,000개에서 숫자 한 글자를 치면 424ms 가 걸렸습니다.

원인은 두 가지였습니다.

1. 한국어 검색 함수(`matchesKorean`)는 초성 검색(`ㄱㅁ` → 국민은행)과 조합 중인 글자(`국미` → 국민)를 맞추려고 글자마다 비교합니다. 그런데 검색어에 **한글이 하나도 없으면** 그 규칙이 쓰일 일이 없습니다. 이때는 그냥 `includes` 로 찾게 했습니다. 5,000개를 "1" 로 거르는 시간이 31ms → 0.7ms 가 됐습니다(CPU 스로틀 없이).
2. Combobox 가 한 글자 입력에 거르기를 **두 번** 하고 있었습니다. 한 번으로 줄였습니다.

```ts
// 한글(음절·낱자모)이 없는 검색어는 초성·조합 규칙이 쓰이지 않아 글자 그대로 찾으면 된다.
// 큰 목록에서 숫자·영문으로 찾을 때 글자마다 아래 비교를 돌던 비용(5,000개에 31 ms)을 없앤다
if (!HANGUL.test(q)) return t.includes(q);
```

같은 측정 안에서 main 과 번갈아 5회 잰 결과, 한 글자 입력이 424ms → 280ms 가 됐습니다. 나머지 조작은 ±16ms 안에서 같았습니다.

여전히 기준을 넘는 조작(목록 열기, 500행 모두 선택 등)은 원인을 확인하고 "알려진 동작" 으로 기록해 두었습니다. 예를 들어 DatePicker 달력 열기는 같은 쪽에 있는 500행 표 때문에 느렸습니다. 표를 빼면 약 180ms 였습니다. 측정용 페이지가 실제 화면보다 무거운 탓이라, 컴포넌트를 고칠 일은 아니었습니다.

## 정리

- 상호작용 반응 시간은 Event Timing API(`PerformanceObserver` 의 `event`)로 잽니다. 같은 `interactionId` 의 가장 긴 값을 씁니다.
- CPU 스로틀은 준비가 끝난 뒤, 잴 조작 직전에 겁니다.
- 비교는 **같은 job 에서 PR 과 main 을 번갈아** 재서 합니다. 다른 날 잰 값끼리 비교하지 않습니다.
- 실험실 값은 흔들리므로 PR 을 막지 않고 보고만 합니다.
- 값이 이상하면 코드보다 **측정 조건**부터 봅니다. 압축하지 않는 측정 서버가 LCP 를 3배 부풀렸습니다.
