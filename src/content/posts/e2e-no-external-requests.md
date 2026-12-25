---
pubDate: 2026-12-25
title: 'E2E 테스트가 인터넷에 기대지 않게 — 바깥 요청 감시'
description: '운영 사이트 파비콘을 받다가 CI Firefox 가 가끔 실패했습니다. page.route 대신 지켜보기만 하는 fixture 로 고쳤습니다.'
tags: ['testing', 'playwright', 'github-actions']
topic: web-platform
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 저장소의 E2E 는 Playwright 로 두 앱을 띄워 봅니다. 하나는 컴포넌트를 모아 둔 Next.js 예제 앱(playground), 하나는 소개 사이트입니다. 둘 다 로컬에서 띄운 서버를 여는데, 2026년 12월 점검 때 보니 **소개 사이트 E2E 가 실제 인터넷에 있는 운영 사이트에 요청을 보내고 있었습니다.**

이 글은 그것을 찾은 과정과, 바깥 요청을 막지 않고 **지켜보기만** 하도록 고친 방법입니다.

## 가끔만 실패한 Firefox

2026-12-11 저장소 전체 점검 보고서에 이 항목이 있습니다.

> Firefox E2E 가 실제 인터넷에 기대고 있다. … 3주 동안 실패 2회(12/1 main push, 12/4 버전 PR #54)·불안정 1회

실패한 job 의 annotation(공개 API 로 읽힘)에는 이렇게 남아 있습니다.

```text
Error: 콘솔 경고·오류가 없어야 한다

- Array []
+ Array [
+   "warning: [JavaScript Warning: \"A resource is blocked by OpaqueResponseBlocking, please check browser console for details.\" {file: \"https://bestow-ui.com/icon-96.png\" line: 0}]",
+ ]
```

E2E 는 쪽마다 콘솔 경고·오류가 0개인지 봅니다. 실패한 테스트는 리디렉트와 320px 가로 스크롤 테스트였는데, 둘 다 테스트 내용과는 상관없이 **파비콘** 경고로 실패했습니다.

소개 사이트는 검색 엔진 기준에 맞추려고 파비콘을 절대 주소(`https://bestow-ui.com/icon-96.png`)로 적습니다. 그래서 로컬 서버에서 쪽을 열어도 브라우저는 파비콘을 운영 사이트에서 받습니다. 이 받아 오기가 CI Firefox 에서 가끔 경고를 냈습니다.

## 지금 브라우저는 정말 바깥으로 나가나

이 글을 쓰며(2026-12-13) 저장소를 따로 복제해 소개 사이트를 빌드하고, 함수 문서 쪽 하나를 열어 `page.on('request')` 로 로컬 서버가 아닌 주소를 모았습니다.

| 브라우저 · 설정                                            | 바깥 요청                         | 콘솔                    |
| ---------------------------------------------------------- | --------------------------------- | ----------------------- |
| Chrome 기본                                                | `icon-96.png` 1번                 | 없음                    |
| Firefox 기본                                               | `icon-96.png` 2번                 | 없음                    |
| Firefox `browser.chrome.site_icons: false`                 | 없음                              | 없음                    |
| Chrome `--host-resolver-rules=MAP bestow-ui.com ~NOTFOUND` | `icon-96.png` 1번(주소를 못 찾음) | `ERR_NAME_NOT_RESOLVED` |

로컬에서는 경고가 나지 않았습니다. CI 에서도 3주에 두세 번이었으니, 한 번 통과했다고 문제가 없다고 볼 수 없는 종류입니다. 원인이 "바깥 네트워크와 운영 사이트 상태" 라서, 테스트가 그것에 기대지 않게 하는 것이 맞다고 판단했습니다.

## 고친 것 1 — 바깥 요청이 있으면 실패

두 앱의 `e2e/fixtures.ts` 에서 `page` fixture 를 넓혔습니다. 테스트가 도는 동안 로컬 서버가 아닌 http(s) 요청을 모아 두었다가, 끝날 때 하나라도 있으면 실패시킵니다(소개 사이트 쪽, 줄인 코드).

```ts
const SITE_FAVICON = `${siteOrigin}/icon-96.png`;

export const test = base.extend<{ problems: string[] }>({
  page: async ({ page, baseURL }, provide) => {
    // E2E 는 인터넷에 기대지 않는다 — 바깥 주소로 가는 요청을 모아 테스트를 실패시킨다(파비콘은 위 SITE_FAVICON).
    // page.route 로 막지 않고 지켜보기만 한다 — route 를 켜면 브라우저 HTTP 캐시가 꺼져, 쪽을 30여 개 여는 테스트가 병렬 실행에서 30초를 넘겼다
    const local = new URL(baseURL ?? 'http://localhost').origin;
    const external: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (/^https?:$/.test(url.protocol) && url.origin !== local && url.href !== SITE_FAVICON) external.push(url.href);
    });
    // …
    await provide(page);
    expect(external, '바깥 주소에 요청하지 않아야 한다').toEqual([]);
  },
```

파비콘만 예외로 둡니다. 위 표처럼 Chrome 은 주소를 못 찾게 해도 **요청 자체는** 일어나기 때문입니다.

## 고친 것 2 — 파비콘은 브라우저 설정으로

파비콘은 페이지가 아니라 브라우저가 따로 받는 것이라, 브라우저마다 설정으로 막았습니다(`playwright.config.ts`).

```ts
...(browser === 'firefox' && { launchOptions: { firefoxUserPrefs: { 'browser.chrome.site_icons': false } } }),
...(browser === 'chromium' && {
  launchOptions: { args: [`--host-resolver-rules=MAP ${new URL(siteOrigin).hostname} ~NOTFOUND`] },
}),
```

Chrome 은 그 대가로 `Failed to load resource` 콘솔 오류를 남겨서, 콘솔 검사에서 **그 주소의 그 메시지만** 뺐습니다. WebKit 은 파비콘을 받지 않아 설정이 필요 없었습니다(코드 주석 기준).

## 왜 page.route 로 막지 않았나

Playwright 로 요청을 막는 가장 흔한 방법은 `page.route` 입니다. 이 방법은 쓰지 않기로 했습니다. [Playwright 문서](https://playwright.dev/docs/api/class-page#page-route)의 `page.route` 항목에는 이런 주의가 있습니다.

> Enabling routing disables http cache.

소개 사이트 E2E 에는 사이트맵의 모든 쪽(30여 개)을 차례로 열어 제목·설명 길이를 보는 테스트가 있습니다. 작업 기록에는 route 를 켰을 때 이 테스트가 병렬 실행에서 30초를 넘겼다(7번 중 5번)고 적혀 있습니다.

이번에 로컬(8코어 Mac)에서 다시 쟀습니다. 모든 요청을 그대로 통과시키는 route(`route.continue()`)만 켜고 끄며 같은 테스트의 시간을 봤습니다.

| 조건                              | 끔                | 켬                |
| --------------------------------- | ----------------- | ----------------- |
| 이 테스트만, Chrome (3번씩)       | 6.4 · 6.9 · 6.6초 | 7.6 · 7.4 · 7.3초 |
| 전체 병렬 실행 속 Chrome (2번씩)  | 10.0 · 9.4초      | 12.3 · 12.6초     |
| 전체 병렬 실행 속 Firefox (2번씩) | 13.6 · 12.8초     | 14.2 · 25.5초     |
| 전체 실행 시간 (133개)            | 2.9 · 3.0분       | 3.2 · 3.7분       |

route 를 켜면 매번 느려졌고, 병렬 실행에서 한 번은 Firefox 가 두 배 가까이 걸렸습니다. 다만 30초를 넘긴 적은 없었습니다. CI 와 로컬은 기기와 동시 실행 수가 다르니, 기록의 숫자를 그대로 재현했다고 말할 수는 없습니다. 분명한 것은 "지켜보기만" 하면 캐시를 건드리지 않아 이 비용이 없다는 점입니다.

## 남은 확인

- 머지한 뒤 2주 동안 CI Firefox E2E 의 실패·불안정이 0인지 봐야 합니다(12/26 무렵). 고치기 전에도 3주에 두세 번이었으니, 며칠 녹색인 것으로는 증명이 되지 않습니다.
- 앞으로 바깥 스크립트·이미지를 쓰는 화면을 만들면, 테스트에서는 가짜 공급자로 바꿔 넣어야 이 감시를 통과합니다. 저장소 규칙에 그렇게 적어 두었습니다.
