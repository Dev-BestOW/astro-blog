---
pubDate: 2026-12-10
title: 'E2E 테스트 간헐 실패 — hydration 전 클릭과 애니메이션'
description: 'CI WebKit 에서만 가끔 깨지던 Playwright 사례 세 가지를 CPU 30배 스로틀로 재현하고 고친 기록입니다.'
tags: ['testing', 'playwright', 'react']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

로컬에서는 늘 통과하는데 CI 에서만, 그것도 WebKit 에서만 가끔 실패하는 테스트가 있었습니다. React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 는 스토리 테스트와 E2E 를 Chromium·WebKit·Firefox 에서 돌리는데, 2026년 10월 20일에 WebKit 만 두 커밋 연속으로 실패했습니다. 다시 돌리면 통과했습니다.

"가끔 실패" 는 재시도로 덮기 쉽지만, 원인을 찾아보면 대개 **테스트가 화면의 준비를 기다리지 않은 것**이었습니다. 세 가지 사례를 정리합니다.

## 1. hydration 전에 누른 클릭이 사라진다

### 증상

E2E 에서 페이지를 열자마자 하는 첫 조작이 가끔 무시됐습니다. DropdownMenu 를 여는 클릭, Combobox 에 치는 글자, FileUpload 의 버튼이 그랬습니다. 메뉴가 열리지 않으니 다음 단계에서 시간 초과로 실패합니다.

### 원인

Playwright 의 `page.goto` 는 기본으로 `load` 이벤트에서 끝납니다. 하지만 서버에서 그린 Next.js 페이지는 load 뒤에도 hydration(React 가 서버 HTML 에 이벤트 핸들러를 붙이는 과정)이 이어질 수 있습니다. 그 사이에 누른 클릭은 버튼 모양은 있어도 **React 핸들러가 아직 없어** 아무 일도 일어나지 않습니다. 사람은 이 틈에 누르기 어렵지만, 테스트 도구는 load 직후에 바로 누릅니다. CI 기계가 느릴 때만 이 틈이 길어져 가끔 실패했던 것입니다.

### 재현

추측으로 고치기 전에 먼저 재현했습니다. 처음에는 JavaScript 파일을 늦게 주는 방법을 써 봤는데, 그러면 `load` 도 같이 늦어져 틈이 생기지 않았습니다. 그래서 Chrome DevTools Protocol 로 **CPU 를 30배 느리게** 만들었습니다. 스크립트는 다 받았지만 실행이 느린 상황, 즉 느린 CI 와 같은 상황입니다.

- 기다리지 않으면: 3번 중 2번 실패
- hydration 을 기다리면: 0번 실패

### 고친 방법

앱이 hydration 을 끝냈다는 표시를 직접 남기고, 테스트가 그것을 기다리게 했습니다. 표시는 최상위 Provider 의 `useEffect` 에서 남깁니다. effect 는 hydration 이 끝난 뒤에 실행되기 때문입니다(실제 코드).

```tsx
// hydration 이 끝났다는 표시 — E2E(fixtures.ts)가 page.goto 뒤에 기다린다. 그 전의 클릭·입력은 이벤트 핸들러가 없어 사라진다
useEffect(() => {
  document.documentElement.dataset.hydrated = '';
}, []);
```

테스트마다 기다리는 코드를 쓰면 빠뜨리기 쉽습니다. 그래서 Playwright fixture 에서 `page.goto` 자체를 감쌌습니다. 모든 E2E 는 `@playwright/test` 대신 이 파일의 `test` 를 씁니다(실제 코드).

```ts
page: async ({ page }, provide) => {
  const goto = page.goto.bind(page);
  page.goto = async (...args) => {
    const response = await goto(...args);
    await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
    return response;
  };
  await provide(page);
},
```

## 2. 닫히는 애니메이션 동안 바깥 요소를 찾지 못한다

같은 날 WebKit 에서 실패한 또 하나는 Modal 의 스토리 테스트였습니다. 대화상자에서 "초대 보내기" 를 누르면 대화상자가 닫히고, 바깥의 `role="status"` 영역에 "초대했어요" 가 나와야 합니다. 테스트는 `findByRole('status')` 로 그 영역을 찾다가 기본 대기 시간 1초를 넘겼습니다.

원인은 **닫히는 애니메이션**이었습니다. 대화상자가 열려 있는 동안 바깥 요소는 `aria-hidden` 으로 숨겨집니다(스크린리더가 대화상자 밖으로 나가지 않게 하는 정상 동작입니다). 닫히는 애니메이션이 끝나 대화상자가 DOM 에서 사라져야 `aria-hidden` 이 풀립니다. 느린 CI 에서는 그 시간이 1초를 넘겼고, 그동안 role 로는 바깥 요소를 찾을 수 없었습니다.

그래서 대화상자가 사라질 때까지 먼저 기다리게 했습니다(실제 코드).

```ts
// 닫히는 애니메이션이 끝나 대화상자가 사라질 때까지 바깥은 aria-hidden 이라 role 로 찾을 수 없다 (느린 CI WebKit 에서 1초를 넘김)
await waitFor(() => expect(dialogElement).not.toBeInTheDocument(), { timeout: 5000 });
await expect(canvas.getByRole('status')).toHaveTextContent('me@bestow.dev 님을 초대했어요.');
```

이 수정이 정말 원인을 잡았는지는 닫힘 애니메이션을 1.5초로 늘려서 확인했습니다. 옛 테스트는 실패하고 새 테스트는 통과했습니다. 느린 기계를 흉내 내는 대신 **기다려야 하는 시간 자체를 늘리는** 방법입니다.

## 3. 테마를 바꾼 직후의 접근성 검사가 대비 위반을 낸다

3주쯤 뒤인 11월 11일, 소개 사이트의 "다크 모드 토글" E2E 가 CI WebKit 에서 가끔 실패했습니다. 토글을 누른 뒤 axe 로 접근성 검사를 하는데 `color-contrast`(글자 대비) 위반이 나왔습니다. 라이트·다크 두 테마 모두 따로 검사하면 위반이 없는데도 그랬습니다.

원인은 **색 전환 애니메이션**이었습니다. 링크·버튼에는 색이 120ms 동안 부드럽게 바뀌는 `transition` 이 있습니다. 테마를 바꾸면 배경은 바로 바뀌는데 글자색은 전환 중이라, 그 순간에는 **새 배경 위에 라이트와 다크 사이의 중간색 글자**가 있습니다. axe 가 그 순간을 재면 대비가 모자랍니다.

재현은 간단했습니다. 토글 직후 기다리지 않고 axe 를 돌리면 WebKit 에서 1개, Chromium 에서 19개 위반이 나왔고, 전환이 끝난 뒤 돌리면 0개였습니다. 재현에서는 Chromium 이 더 많이 걸렸는데 CI 에서는 WebKit 만 실패했습니다. 결과가 브라우저보다 **검사하는 순간**에 달려 있다는 뜻입니다.

고정된 시간(예: 200ms)을 기다리는 대신, 페이지에서 **돌고 있는 애니메이션이 모두 끝날 때까지** 기다립니다. `document.getAnimations()` 는 CSS transition·animation 을 모두 돌려줍니다. 다만 로딩 스피너처럼 끝나지 않는 애니메이션은 빼야 영원히 기다리지 않습니다(실제 코드).

```ts
// 테마를 바꾼 직후에는 색 전환(transition 120ms)이 도는 중이라 중간색으로 대비가 모자라게 나온다 —
// 소개 사이트 E2E 가 CI WebKit 에서 이렇게 실패했다. 끝나는 애니메이션만 기다린다(무한 반복 제외)
await page.evaluate(() =>
  Promise.all(
    document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map((animation) => animation.finished.catch(() => {})),
  ),
);
```

이 코드는 axe 를 돌리는 공용 함수 맨 앞에 넣어, 모든 접근성 검사가 같은 조건에서 재게 했습니다.

## 정리

- 세 사례 모두 **테스트가 화면의 준비를 기다리지 않은 것**이 원인이었습니다. hydration, 닫힘 애니메이션, 색 전환입니다.
- 재시도를 늘리기 전에 재현부터 합니다. JS 를 늦게 주면 load 도 늦어져 재현되지 않았고, **CPU 스로틀**(CDP `Emulation.setCPUThrottlingRate`)로 느린 CI 를 흉내 내야 했습니다. 애니메이션 문제는 **애니메이션을 길게 늘려** 재현했습니다.
- 기다리는 코드는 테스트마다 쓰지 않고 fixture(`page.goto`)와 공용 함수(axe 검사)에 넣어 빠뜨리지 않게 합니다.
- 고정 시간 대신 **조건**을 기다립니다. `html[data-hydrated]`, 요소가 사라짐, `getAnimations()` 의 `finished` 입니다.
- 새 E2E 는 `--repeat-each 5` 로 여러 번 돌려 보고 넣습니다. 한 번 통과는 아무것도 보장하지 않습니다.
