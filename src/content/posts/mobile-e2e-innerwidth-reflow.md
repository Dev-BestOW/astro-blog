---
pubDate: 2026-12-27
title: '모바일 E2E 가로 넘침 검사 — innerWidth 함정'
description: 'Pixel 7 에뮬레이션에서는 내용이 넓어지면 화면 폭 값도 따라 늘어 문제를 놓쳤습니다. 기기 폭과 견주도록 고쳤습니다.'
tags: ['testing', 'playwright', 'mobile', 'accessibility']
topic: react-design-system
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 의 E2E 는 원래 데스크톱 브라우저 크기로만 돌았습니다. 2026-10-19 에 Playwright 의 기기 에뮬레이션으로 **Pixel 7(Chromium)·iPhone 15(WebKit)** 프로젝트를 더했습니다. 좁은 화면에서 가로 스크롤이 생기지 않는지(리플로), 마우스가 아니라 탭으로 Select·DatePicker·Modal 같은 컴포넌트를 열고 고를 수 있는지 봅니다.

이 글은 그때 만든 테스트와, 가로 넘침 검사가 **넘침을 놓치던** 이유입니다.

## 설정 — 모바일 프로젝트는 모바일 테스트만

데스크톱 프로젝트와 모바일 프로젝트를 브라우저마다 나눴습니다. 모바일 프로젝트는 `mobile.spec.ts` 만 돌립니다(줄인 설정).

```ts
const desktop = { chromium: 'Desktop Chrome', webkit: 'Desktop Safari', firefox: 'Desktop Firefox' } as const;
// 모바일(터치·좁은 화면) 프로젝트 — mobile.spec.ts 만 돈다. Playwright 는 Firefox 모바일 에뮬레이션을 지원하지 않는다
const mobile = { chromium: 'Pixel 7', webkit: 'iPhone 15' } as const;

projects: browsers.flatMap((browser) => {
  const projects = [
    {
      name: browser,
      testIgnore: /mobile\.spec\.ts/,
      use: { ...devices[desktop[browser]], viewport: { width: 1280, height: 900 } },
    },
  ];
  const device = mobile[browser];
  if (device)
    projects.push({ name: `${browser}-mobile`, testMatch: /mobile\.spec\.ts/, use: { ...devices[device] } });
  return projects;
}),
```

## 탭으로 조작하기

`click()` 대신 `tap()` 을 씁니다. Playwright 문서는 `tap()` 에 브라우저 컨텍스트의 `hasTouch` 가 켜져 있어야 한다고 적는데, `Pixel 7`·`iPhone 15` 기기 설정에는 이미 `hasTouch: true` 가 들어 있습니다. 예를 들어 Drawer 는 탭으로 열고, 화면 안에 들어오는지 보고, 안의 체크박스를 탭한 뒤 닫습니다.

```ts
test('Drawer: 탭으로 열면 화면 안에 들어오고, 닫기를 탭해 닫는다', async ({ page }) => {
  await page.goto('/navigation');
  await page.getByRole('button', { name: '필터' }).tap();
  const drawer = page.getByRole('dialog', { name: '필터' });
  await expect(drawer).toBeVisible();
  const box = (await drawer.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await drawer.getByRole('checkbox', { name: '예약 중' }).tap();
  await expect(drawer.getByRole('checkbox', { name: '예약 중' })).toBeChecked();
  await drawer.getByRole('button', { name: '닫기' }).first().tap();
  await expect(drawer).toBeHidden();
});
```

같은 방식으로 Select·Combobox·DatePicker·Modal·DropdownMenu 를 하나씩 봅니다. 2026-12-13 에 저장소를 따로 복제해 다시 돌렸을 때 두 기기 모두 10개씩, 20개가 통과했습니다(지금은 리플로 검사 쪽이 `/orders` 까지 4개입니다).

## 가로 넘침 검사가 넘침을 놓친 이유

리플로 테스트는 쪽을 열고 문서 폭이 화면보다 넓지 않은지 봅니다. 처음에는 브라우저의 화면 폭(`window.innerWidth`)과 견줬는데, 이것이 넘침을 잡지 못했습니다. 기록에는 "리플로 검사가 넓어진 innerWidth 와 비교해 놓치던 것" 이라고 적혀 있습니다.

이 글을 쓰며 같은 현상을 다시 확인했습니다. 빈 쪽에 폭 300px·600px 짜리 상자를 하나 두고, 세 가지 조건에서 값을 읽었습니다.

| 조건                          | 상자  | `innerWidth` | `scrollWidth` | `clientWidth` |
| ----------------------------- | ----- | ------------ | ------------- | ------------- |
| Pixel 7 (Chrome) · 화면 412   | 300px | 412          | 412           | 412           |
| Pixel 7 (Chrome) · 화면 412   | 600px | **600**      | 600           | 412           |
| iPhone 15 (WebKit) · 화면 393 | 600px | 393          | 600           | 393           |
| 데스크톱 Chrome · 폭 412      | 600px | 412          | 600           | 412           |

Pixel 7 에뮬레이션에서는 내용이 넘치자 `innerWidth` 가 600 으로 **내용을 따라 넓어졌습니다.** 그래서 `scrollWidth <= innerWidth` 는 600 ≤ 600 으로 통과합니다. 같은 600px 상자라도 iPhone 15(WebKit)와 데스크톱 Chrome 에서는 `innerWidth` 가 화면 폭 그대로였습니다. 그러니 Chromium 모바일에서만 놓치는 검사였습니다.

그래서 비교 기준을 브라우저가 알려 주는 값이 아니라 **테스트가 정한 기기 화면 폭**으로 바꿨습니다.

```ts
for (const path of ['/', '/interactive', '/navigation', '/orders']) {
  test(`${path} — 좁은 화면에서 가로 스크롤이 없다 (리플로)`, async ({ page }) => {
    await page.goto(path);
    // 기기 화면 폭과 비교한다 — 넘치면 모바일 브라우저가 화면 폭(innerWidth)을 넓혀 버려 innerWidth 와 비교하면 잡히지 않는다
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}
```

`page.viewportSize()` 는 기기 설정에서 정한 폭(Pixel 7 은 412)을 그대로 돌려줍니다. 표에서 보듯 `document.documentElement.clientWidth` 도 412 로 남아 있었지만, 테스트가 이미 아는 값과 견주는 쪽이 더 단순합니다.

## 같은 작업에서 찾은 것

모바일 프로젝트를 처음 돌린 날, 예제 앱의 머리글·버튼 줄·아바타 줄이 좁은 화면에서 넘쳐 화면 폭을 넓히고 버튼을 덮는 것을 찾았습니다. 컴포넌트가 아니라 예제 앱의 배치 문제라(기록에 "라이브러리 버그 아님") 그 줄들이 줄바꿈되게 고쳤습니다.

## 에뮬레이션으로 안 되는 것

기기 에뮬레이션은 화면 크기·터치 같은 조건을 흉내 냅니다. 가상 키보드가 올라와 입력 칸을 가리는지 같은 것은 실제 기기에서 사람이 봐야 합니다. 기록에 남은 확인은 이렇습니다.

- iOS Safari: 2026-11-05 확인 — 주문 등록 Modal, 화면 아래쪽 Drawer. Drawer 에는 입력 칸이 있는 화면이 없어서 이때 "받는 사람 이메일" 칸을 더했습니다.
- Android Chrome: 아직 하지 않았습니다(런칭 뒤로 미룸).

## 정리

- 모바일 에뮬레이션에서 가로 넘침을 볼 때는 `scrollWidth` 를 `innerWidth` 가 아니라 **기기 화면 폭**(`page.viewportSize().width`)과 견줍니다. Pixel 7(Chromium) 에뮬레이션에서는 `innerWidth` 가 내용을 따라 넓어졌습니다.
- 같은 검사를 데스크톱 크기에서만 돌리면 이 차이가 드러나지 않습니다. iPhone 15(WebKit)에서도 드러나지 않았습니다.
- 에뮬레이션이 대신하지 못하는 가상 키보드 같은 것은 실제 기기 확인 목록으로 따로 둡니다.
