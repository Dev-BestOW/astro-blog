---
pubDate: 2026-12-22
title: '한글 입력 중 Enter 가 두 번 처리될 때 — isComposing'
description: '검색 목록에서 은행을 고르면 입력창이 "국민은행국" 으로 깨졌습니다. 조합 중인 키를 거르는 조건과 Chrome 에서 재현한 E2E 입니다.'
tags: ['react', 'korean', 'testing', 'playwright']
topic: korean-ui
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 의 Combobox 는 입력하면 목록이 걸러지고, ↓·↑ 로 고른 항목을 Enter 로 선택하는 컴포넌트입니다. 2026-10-30 에 코드 안정화 점검을 하다가, 한글로 입력하고 바로 Enter 를 누르면 입력창 글자가 깨지는 문제를 실제 Chrome 에서 재현했습니다.

```text
입력: 국  →  Enter
기대: 국민은행
실제: 국민은행국
```

이 글은 원인, 고친 한 줄, 그리고 한글 입력을 Playwright 로 흉내 내 재현한 테스트입니다.

## 한글 입력의 Enter 는 두 번 온다

한글은 입력기(IME)가 자모를 모아 한 글자로 **조합**합니다. "국" 을 치고 아직 다음 글자를 치지 않았다면 "국" 은 조합 중입니다. 이때 Enter 를 누르면 그 Enter 는 먼저 **조합을 끝내는 데** 쓰입니다.

E2E 에 적어 둔 macOS Chrome 의 순서는 이렇습니다.

1. 조합 중에 `keydown`(Enter, `keyCode` 229)
2. 조합 확정 — "국" 이 입력창에 들어감
3. 다시 일반 `keydown`(Enter, `keyCode` 13)

Combobox 의 `keydown` 처리는 1번 Enter 를 "항목 고르기" 로 받았습니다. 입력창 값을 "국민은행" 으로 바꾼 직후 2번에서 조합이 끝나며 "국" 이 그 뒤에 붙었습니다. 그래서 "국민은행국" 이 됩니다.

점검 계획서에는 처음에 다른 증상을 예상해 적었습니다. 조합 중 Enter 로 목록이 닫히고, 3번 Enter 가 닫힌 목록에서 `preventDefault` 를 거치지 않아 **폼이 제출될 수 있다**는 것이었습니다. 실제 Chrome 에서 재현해 보니 증상은 폼 제출이 아니라 글자 깨짐이었습니다. 그래서 계획서에도 "점검 때 예상한 폼 제출이 아니라 글자 깨짐이 실제 증상이었다" 고 고쳐 적었습니다.

## 고친 코드

`keydown` 처리 맨 앞에서 조합 중인 키를 그냥 돌려보냅니다. 지금은 Combobox·MultiCombobox 가 같은 함수를 씁니다.

```ts
export const isComposingKey = (event: KeyboardEvent<HTMLInputElement>) =>
  event.nativeEvent.isComposing || event.keyCode === 229;
```

```ts
const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
  if (isComposingKey(event)) return;
  switch (event.key) {
    // ↓·↑·Enter·Esc·Tab 처리 …
```

(줄인 코드. `isComposingKey` 는 `useComboboxList.ts` 에 있습니다.)

조합 중 키를 건너뛰면 1번 Enter 는 조합만 끝내고, 3번 Enter 가 항목을 고릅니다. Tab 도 조합 중에는 건너뛰지만, 입력창을 떠날 때의 blur 처리가 목록을 닫습니다.

그 뒤 만든 SearchInput(Enter 로 검색)에도 같은 조건을 넣었습니다. 조합을 끝내는 Enter 는 검색이 아니기 때문입니다.

### isComposing 만으로는 모자란 이유

`isComposing` 만 보면 될 것 같지만, [MDN 의 keydown 문서](https://developer.mozilla.org/en-US/docs/Web/API/Element/keydown_event)는 조합 중 `keydown` 을 모두 거르려면 `event.isComposing || event.keyCode === 229` 처럼 하라고 예를 들고, 그 이유를 이렇게 적습니다.

> `compositionend` may fire _before_ `keydown` when typing the last character that closes the IME. In these cases, `isComposing` is false even when the event is part of composition. However, `KeyboardEvent.keyCode` is still `229` in these cases, so it's still advisable to check `keyCode` as well, although it's deprecated.

`keyCode` 는 폐기 예정(deprecated) API 지만, 이 경우를 잡으려면 아직 같이 봐야 합니다. 코드 주석에는 이 경우를 Safari 라고 적어 두었습니다. 다만 Safari 의 실제 입력 순서는 직접 재현하지 않았고, 단위 테스트로 두 조건(`isComposing: true`, `keyCode: 229`)을 각각 확인했습니다.

## 테스트 1 — 단위 테스트

jsdom 에서는 입력기가 없으니 이벤트 속성만 흉내 냅니다. 두 경우 모두 첫 Enter 는 고르지 않고, 이어지는 Enter 로 고르는지 봅니다.

```tsx
it.each([
  ['조합 중(isComposing)', { isComposing: true }],
  ['조합 직후 Safari(keyCode 229)', { keyCode: 229 }],
])('한글 %s Enter 는 항목을 고르지 않고, 이어지는 Enter 로 고른다', (_, composing) => {
  const onValueChange = vi.fn();
  render(<Combobox label="과일" options={fruits} onValueChange={onValueChange} />);
  fireEvent.change(input(), { target: { value: '사' } });

  fireEvent.keyDown(input(), { key: 'Enter', ...composing });
  expect(onValueChange).not.toHaveBeenCalled();
  expect(input().getAttribute('aria-expanded')).toBe('true');

  fireEvent.keyDown(input(), { key: 'Enter' });
  expect(onValueChange).toHaveBeenCalledWith('apple');
});
```

이 테스트는 조건이 들어 있는지만 확인합니다. **실제 입력기에서 글자가 깨지는지**는 브라우저에서 봐야 합니다.

## 테스트 2 — Chrome 에서 한글 입력 흉내 내기

Playwright 의 `keyboard.type` 은 입력기를 거치지 않습니다. 대신 Chrome DevTools Protocol(CDP)의 `Input.imeSetComposition` 으로 조합 중 상태를 만들고, `Input.dispatchKeyEvent` 로 위의 순서대로 키를 보냈습니다(줄인 코드).

```ts
test.skip(browserName !== 'chromium', 'IME 입력은 Chromium 의 CDP 로만 만들 수 있다');

// macOS Chrome 의 한글 입력 순서: 조합 중 keydown(229) → 조합 확정 → 일반 Enter keydown
const cdp = await page.context().newCDPSession(page);
const enter = { key: 'Enter', code: 'Enter' };
await cdp.send('Input.imeSetComposition', { text: '국', selectionStart: 1, selectionEnd: 1 });
await expect(page.getByRole('option', { name: '국민은행' })).toBeVisible();
await cdp.send('Input.dispatchKeyEvent', {
  type: 'rawKeyDown',
  ...enter,
  windowsVirtualKeyCode: 229,
  nativeVirtualKeyCode: 229,
});
await cdp.send('Input.insertText', { text: '국' });
await expect(input).toHaveValue('국');
await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...enter, windowsVirtualKeyCode: 13 });
await cdp.send('Input.dispatchKeyEvent', { type: 'char', ...enter, text: '\r', windowsVirtualKeyCode: 13 });
await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter, windowsVirtualKeyCode: 13 });

await expect(input).toHaveValue('국민은행');
await expect(page.getByRole('listbox')).toBeHidden();
expect(await page.evaluate(() => (window as unknown as { submits: number }).submits)).toBe(0);
```

테스트는 Next.js 예제 앱의 폼 안에 있는 "결제 은행" Combobox 에서 돕니다. 마지막 줄은 폼 `submit` 이벤트 횟수를 세어, Enter 로 항목을 고르는 동안 폼이 제출되지 않았는지 봅니다.

### 고치기 전 코드로 다시 돌려 보기

이 글을 쓰면서(2026-12-13) 테스트가 정말 버그를 잡는지 다시 확인했습니다. 저장소를 따로 복제해 `isComposingKey` 가 늘 `false` 를 돌려주게 바꾸고, 패키지와 예제 앱을 다시 빌드한 뒤 같은 테스트를 시스템 Chrome 으로 돌렸습니다.

```text
Error: expect(locator).toHaveValue(expected) failed
Expected: "국"
Received: "국민은행국"
```

조합이 확정된 바로 그 자리에서 값이 "국민은행국" 이었습니다. 원래 코드로 되돌리면 같은 테스트가 통과합니다.

## 정리

- 한글 입력에서 조합 중에 누른 Enter 는 조합을 끝내는 키입니다. `keydown` 으로 무언가를 고르거나 보내는 컴포넌트는 그 키를 걸러야 합니다.
- 조건은 `event.isComposing || event.keyCode === 229` 입니다. React 에서는 `event.nativeEvent.isComposing` 으로 읽었습니다.
- jsdom 단위 테스트는 조건만 확인합니다. 실제로 글자가 깨지는지는 CDP 로 입력기를 흉내 낸 Chrome E2E 로 확인했고, Safari·Firefox 의 실제 입력기는 재현하지 않았습니다.
