---
pubDate: 2026-12-18
title: '예약 시간 칸 만들기 — 네이티브 radio 와 접근 가능한 이름'
description: '병원·미용실 예약처럼 30분 간격 시간을 고르는 TimeSlotPicker 를 만들며 겪은 클릭 가로막힘과 이름 속 공백 문제를 정리합니다.'
tags: ['react', 'accessibility', 'forms']
topic: accessibility
series: 'BestOW UI 만들기'
draft: false
---

병원·미용실·상담 예약 화면에는 대개 시간 칸이 줄지어 있습니다. "오전 9:00, 9:30, 10:00 …" 중 하나를 누르고, 이미 찬 시간은 "마감" 으로 막혀 있습니다. 한국 서비스에서 흔한 화면인데, 시계 모양 TimePicker 는 있어도 이런 **시간 칸 고르기**를 따로 둔 디자인 시스템은 드뭅니다.

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 의 한국 키트에 [TimeSlotPicker](https://bestow-ui.com/components/time-slot-picker/) 를 추가했습니다. 만들면서 겪은 두 가지 문제와 고친 방법을 정리합니다.

```tsx
<TimeSlotPicker
  label="방문 시간"
  min="09:00"
  max="18:00"
  step={30}
  groupByPeriod
  isTimeDisabled={(time) => booked.includes(time)}
  name="visitTime"
/>
```

## 칸은 네이티브 radio

시간 칸은 "여럿 중 하나 고르기" 이니 라디오 버튼입니다. 같은 디자인 시스템의 RadioGroup 처럼 **네이티브 `<input type="radio">`** 로 만들었습니다. RadioGroup 을 Radix 에서 네이티브로 바꾼 이유는 [Radix RadioGroup 화살표 키 선택 누락과 해결](/posts/radix-radiogroup-native-radio/) 에 정리했습니다.

네이티브 radio 는 브라우저가 많은 일을 해 줍니다.

- 화살표 키로 옮기면 선택도 따라오고, **막힌(disabled) 칸은 건너뜁니다.** 마감 칸을 건너뛰는 코드를 따로 쓸 필요가 없습니다.
- 같은 `name` 의 radio 묶음은 Tab 한 번으로 들어가고 나옵니다.
- 폼 제출 값과 `required` 검사를 브라우저가 합니다.

모양은 radio 를 숨기고 바로 뒤의 `<label>` 이 칸으로 그립니다. 선택·포커스 모양은 형제 선택자(`input:checked + label`)로 줍니다.

## 문제 1: 숨긴 radio 를 자동화 도구가 누르지 못했다

처음에는 radio 를 다른 곳처럼 **1px 크기로 숨기는** 스크린리더 전용 스타일로 숨겼습니다. 화면에서는 label 을 누르면 radio 가 선택되니 잘 동작했습니다.

그런데 예제 앱의 E2E 에서 Playwright 의 `check()` 가 30초를 기다리다 실패했습니다. `check()` 는 요소의 **한가운데를 실제로 클릭**합니다. 1px radio 의 한가운데 위에는 보이는 칸(label)이 덮여 있었고, Playwright 는 "다른 요소가 클릭을 가로챈다" 며 그 요소가 비켜 주기를 계속 기다렸습니다.

`force: true` 로 강제로 누르거나 label 을 누르게 테스트를 바꿀 수도 있었습니다. 하지만 사용자가 같은 도구로 자기 화면을 테스트할 때도 똑같이 막힙니다. 그래서 테스트가 아니라 컴포넌트를 고쳤습니다. **투명한 radio 를 칸 전체에 덮었습니다**(실제 코드).

```ts
/**
 * 투명한 radio 를 칸 전체에 덮는다 — 누르는 자리가 곧 radio 라 클릭·터치·테스트 도구(Playwright check())가 그대로 닿는다
 * (1px 로 숨기면 보이는 칸(label)이 가로막아 자동화가 실패했다). 포커스·선택 모양은 바로 뒤 label 이 그린다.
 */
export const input = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  margin: 0,
  opacity: 0,
  appearance: 'none',
  cursor: 'pointer',
  zIndex: 1,
  selectors: {
    '&:disabled': { cursor: 'not-allowed' },
  },
});
```

이제 누르는 자리가 곧 radio 입니다. 마우스·터치·자동화 도구가 모두 radio 를 직접 누릅니다.

한 가지가 따라왔습니다. 마우스를 올린 모양(hover)을 label 의 `:hover` 로 주고 있었는데, 이제 마우스는 label 이 아니라 그 위의 radio 에 올라갑니다. 그래서 hover 모양도 radio 기준의 형제 선택자로 바꿨습니다. 막힌 칸에는 hover 모양이 나오지 않게 `:not(:disabled)` 를 붙였습니다(실제 코드 일부).

```ts
selectors: {
  [`${input}:not(:disabled):hover + &`]: { borderColor: vars.color.primary.solid },
  [`${input}:checked + &`]: {
    borderColor: vars.color.primary.solid,
    backgroundColor: vars.color.primary.solid,
    color: vars.color.primary.contrast,
  },
  [`${input}:focus-visible + &`]: { outline: `2px solid ${vars.color.border.focus}`, outlineOffset: '2px' },
  [`${input}:disabled + &`]: { cursor: 'not-allowed', opacity: vars.opacity.disabled },
},
```

선택 모양이 배경색이라 윈도우 고대비 모드에서는 사라집니다. 고대비 모드에서는 시스템 강조색으로 다시 그리게 했습니다. 이 방법은 [윈도우 고대비 모드](/posts/forced-colors-mode/) 글과 같습니다.

## 문제 2: "오전 9:30" 이 "오전9:30" 이 됐다

`groupByPeriod` 를 켜면 칸을 "오전"·"오후" 묶음으로 나누고, 묶음 제목이 보이니 칸에는 "9:30" 만 씁니다. 하지만 스크린리더가 칸 하나만 읽을 때 "9:30" 이면 오전인지 오후인지 모릅니다. 그래서 **접근 가능한 이름은 "오전 9:30"** 으로 해야 합니다.

그리고 이름에는 **화면 글자가 그대로 들어 있어야** 합니다. 음성으로 조작하는 사용자는 화면에 보이는 글자("9:30")를 말해 누르기 때문입니다(KWCAG 6.5.3, axe 규칙 `label-content-name-mismatch`).

처음에는 화면에서 숨긴 조각을 앞에 붙였습니다.

```tsx
// 처음 버전의 구조 (줄인 코드)
<label>
  <span className={visuallyHidden}>오전 </span>
  9:30
</label>
```

이름이 "오전 9:30" 이 될 것으로 생각했는데, 단위 테스트(jsdom·Testing Library)에서 계산된 이름은 **"오전9:30"** 이었습니다. 숨긴 조각 끝의 공백이 이름 계산에서 사라졌습니다. 실제 브라우저와 스크린리더가 이 공백을 어떻게 다루는지까지는 확인하지 않았습니다. 다만 **도구마다 공백을 다르게 다룰 수 있는 구조**라는 것은 분명했습니다.

그래서 이름을 조각으로 나누지 않고, **온전한 이름 하나를 숨긴 글자로** 넣고 화면 글자는 `aria-hidden` 으로 이름 계산에서 뺐습니다(실제 코드).

```tsx
<label htmlFor={id} className={styles.button({ size })}>
  <span className={visuallyHidden}>{accessibleName}</span>
  <span aria-hidden>{visible}</span>
  {unavailableLabel && (
    <span aria-hidden className={styles.unavailable}>
      {unavailableLabel}
    </span>
  )}
</label>
```

이름은 "오전 9:30", 마감 칸이면 "오전 9:30 마감" 입니다. 화면 글자 "9:30" 과 "마감" 이 이름 안에 낱말로 들어 있으니 위의 규칙도 지킵니다. 공백이 이름 안의 문자열 하나에 있으니 어느 도구에서도 잘릴 곳이 없습니다.

"오전"·"오후" 묶음은 `role="group"` 에 제목을 이어 둡니다. 그래서 칸이 어느 묶음에 있는지도 보조기기에 전해집니다.

## 칸이 수백 개일 때

5분 간격으로 하루를 보여 주면 칸이 288개입니다. 하나를 고를 때마다 288칸을 모두 다시 그리면 느려질 수 있습니다. 칸 컴포넌트를 `memo` 로 감싸고, 고르기 함수는 **늘 같은 함수**를 넘겨서, 선택이 바뀐 두 칸(전에 골랐던 칸, 새로 고른 칸)만 다시 그리게 했습니다(실제 코드).

```tsx
// 칸(memo)에 늘 같은 함수를 넘겨, 하나를 고를 때 바뀐 두 칸만 다시 그리게 한다(5분 간격 하루처럼 칸이 수백 개일 때를 위해)
const handleChangeRef = useRef(handleChange);
useIsomorphicLayoutEffect(() => {
  handleChangeRef.current = handleChange;
});
const onSelect = useCallback((next: string) => handleChangeRef.current(next), []);
```

PR 마다 재는 성능 측정에 "288칸에서 한 칸 고르기" 를 넣었습니다. CPU 를 4배 느리게 한 조건에서 **144ms** 로, 구글의 "좋음" 기준(200ms) 안입니다.

## 정리

- 시간 칸 고르기는 네이티브 radio 로 만들면 화살표 이동·막힌 칸 건너뛰기·폼 제출을 브라우저가 해 줍니다.
- radio 를 1px 로 숨기면 위에 덮인 label 이 클릭을 가로채 Playwright `check()` 같은 도구가 실패합니다. **투명한 radio 를 칸 전체에 덮으면** 누르는 자리가 곧 radio 입니다. hover 모양도 radio 기준으로 옮깁니다.
- 접근 가능한 이름을 숨긴 조각과 보이는 글자로 나눠 만들면 조각 끝 공백이 사라질 수 있습니다. **온전한 이름 하나를 숨긴 글자로** 넣고 보이는 글자는 `aria-hidden` 으로 뺍니다.
- 칸이 많으면 칸을 `memo` 로 감싸고 고르기 함수를 고정해, 바뀐 칸만 다시 그립니다.
