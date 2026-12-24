---
pubDate: 2026-12-24
title: 'Radix 없이 Switch 만들기 — 번들 크기 실측'
description: 'Switch 를 button 으로 다시 만들었지만 폼 묶음은 0.44 kB 만 줄었습니다. 큰 차이는 네이티브 select 쪽에서 났습니다.'
tags: ['react', 'performance', 'design-system', 'forms']
topic: react-design-system
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 는 Select·Dialog·Popover 같은 컴포넌트를 Radix UI 위에 만듭니다. 2026-10-21 에 번들 크기를 줄이려고 두 가지를 했습니다.

1. Switch 를 Radix 없이 `<button role="switch">` 로 다시 만들기
2. 브라우저 기본 `<select>` 를 쓰는 NativeSelect 추가하기

결과는 예상과 달랐습니다. 1번은 공을 들였는데 폼 묶음 번들이 거의 줄지 않았고, 2번은 같은 묶음을 7분의 1 크기로 만들었습니다. 이 글은 두 작업의 코드와 측정값입니다.

## 무엇으로 재나

번들 크기는 [size-limit](https://github.com/ai/size-limit) 으로 잽니다. 저장소의 `.size-limit.json` 에 "이 컴포넌트들을 가져다 쓰면 얼마인가" 를 묶음으로 적어 두고, CI 가 한도를 넘으면 실패시킵니다. 크기는 react·react-dom 을 뺀, minify + brotli 압축 기준입니다.

이번 일과 관련된 묶음은 이 둘입니다.

```json
{
  "name": "react: 폼 세트 (TextField·Select·Checkbox·RadioGroup·Switch·Textarea·Button)",
  "import": "{ TextField, Select, Checkbox, RadioGroup, Switch, Textarea, Button }",
  "limit": "33 kB"
},
{
  "name": "react: 폼 세트 — NativeSelect 판 (TextField·NativeSelect·Checkbox·RadioGroup·Switch·Textarea·Button)",
  "import": "{ TextField, NativeSelect, Checkbox, RadioGroup, Switch, Textarea, Button }",
  "limit": "4.3 kB"
}
```

(줄인 설정. 실제 항목에는 `path`·`ignore` 가 더 있습니다.)

## Switch 를 button 으로

Switch 는 화면에서는 버튼 하나지만, 폼 안에서는 체크박스처럼 움직여야 합니다. 이름(`name`)으로 값이 제출되고, `required` 면 꺼진 채 제출을 막고, `form.reset()` 에 처음 값으로 돌아가야 합니다. 버튼은 이것들을 하지 못합니다.

그래서 Radix Switch 와 같은 방식을 택했습니다. 화면에는 `<button role="switch">` 를 두고, **폼 안에 있을 때만** 숨긴 checkbox 를 하나 더 그립니다. 폼 제출·검증·reset 은 이 checkbox 가 맡습니다(줄인 코드).

```tsx
<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-required={required}
  onClick={handleClick}
  // …
/>
{inForm && (
  <input
    ref={inputRef}
    type="checkbox"
    aria-hidden
    tabIndex={-1}
    defaultChecked={checked}
    required={required}
    name={name}
    value={value}
    // …
  />
)}
```

`inForm` 은 처음에 `true` 입니다. 서버 렌더링에서도 숨긴 input 을 그려 두어 자바스크립트가 뜨기 전에도 폼에 값이 들어가게 하고, 마운트한 뒤 `button.form` 이 없으면(폼 밖이면) 뺍니다.

### 바깥 form 의 onChange 에 알리기

까다로운 것은 바깥 `<form onChange>` 입니다. 네이티브 체크박스를 누르면 `change` 가 폼까지 올라가는데, 버튼은 그렇지 않습니다. 그래서 스위치가 바뀌면 숨긴 input 의 값을 맞추고 `click` 을 보내 React 가 `change` 로 전달하게 했습니다.

```tsx
// input.checked 를 React 의 값 추적을 거치지 않고 바꾼다 — 그래야 뒤에 보내는 click 을 React 가 "바뀜" 으로 보고
// 바깥 <form onChange> 등에 change 를 전달한다
function setNativeChecked(input: HTMLInputElement, checked: boolean) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set?.call(input, checked);
}

useEffect(() => {
  const input = inputRef.current;
  if (!input || input.checked === checked) return;
  setNativeChecked(input, checked);
  if (userToggled.current) input.dispatchEvent(new Event('click', { bubbles: true }));
  userToggled.current = false;
}, [checked]);

const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
  userToggled.current = true;
  setChecked(!checked);
  // form 안에서는 숨긴 input 이 click 을 대신 올려보낸다 — 바깥에서 click 이 두 번 잡히지 않게
  if (inForm) event.stopPropagation();
};
```

이 두 군데는 "바깥 form 의 onChange 와 onClick 에 한 번씩 알린다" 라는 단위 테스트가 지킵니다. 이 글을 쓰며(2026-12-13) 저장소를 따로 복제해, 한 줄씩 바꿔서 그 테스트를 돌려 봤습니다(jsdom).

| 바꾼 것                                        | 결과                                      |
| ---------------------------------------------- | ----------------------------------------- |
| 네이티브 setter 대신 `input.checked = checked` | 실패 — `onChange` 가 1번이어야 하는데 0번 |
| `event.stopPropagation()` 을 뺌                | 실패 — `onClick` 이 1번이어야 하는데 2번  |
| 원래 코드                                      | Switch 테스트 12개 모두 통과              |

`input.checked = checked` 로 바꾸면 React 가 값이 이미 바뀐 것으로 기억해, 뒤에 보낸 `click` 을 "바뀜" 으로 보지 않습니다. `stopPropagation` 을 빼면 버튼의 click 과 숨긴 input 의 click 이 둘 다 폼까지 올라갑니다.

### 줄어든 크기

Switch 하나만 가져올 때의 크기를 다시 쟀습니다(2026-12-13).

| 가져온 것                                       | 크기(brotli) |
| ----------------------------------------------- | ------------ |
| `@radix-ui/react-switch` 1.4.1 (`Root`·`Thumb`) | 4.07 kB      |
| 지금 BestOW `Switch`                            | 1.43 kB      |

Radix 쪽은 스위치 동작만이고, BestOW 쪽은 스타일 클래스와 공용 함수까지 포함한 크기라 같은 조건의 비교는 아닙니다.

그런데 **폼 세트 묶음**은 거의 줄지 않았습니다. 당시 기록은 30.08 → 29.64 kB, 0.44 kB 입니다. 같은 묶음에 있는 Select 가 여전히 Radix 를 쓰고, Radix 컴포넌트들은 공용 부품(primitive 등)을 나눠 씁니다. Switch 가 Radix 를 그만 써도 그 부품은 Select 때문에 그대로 남았습니다.

## NativeSelect 를 따로 두다

같은 날 번들을 소스 파일별로 나눠 본 기록에는 "큰 덩어리는 모두 Radix" 라고 적혀 있습니다. 폼 세트에서는 Radix Select 와 그것이 쓰는 위치 계산(popper·floating-ui)입니다.

Select 를 없애지는 않았습니다. 목록 모양을 꾸미거나 항목에 아이콘을 넣는 화면에는 여전히 필요합니다. 대신 브라우저 기본 `<select>` 에 같은 모양을 입힌 NativeSelect 를 더했습니다. 컴포넌트 설명에 둘을 고르는 기준을 적었습니다.

```tsx
/**
 * 브라우저 기본 `<select>` 에 Select 와 같은 모양을 입힌 것. Radix 가 없어 가볍고(폼 세트 번들이 크게 준다),
 * 모바일에서는 운영체제의 선택 화면이 열린다. `register(...)` 를 그대로 펼칠 수 있다.
 * 목록 모양을 꾸미거나 항목에 아이콘을 넣어야 하면 Select 를 쓴다.
 */
```

네이티브 `<select>` 라서 react-hook-form 의 `register(...)` 를 그대로 펼칠 수 있고, `required` + placeholder 면 고르기 전까지 폼 검증에 실패하는 것도 브라우저가 해 줍니다. 단위 테스트 8개가 이것들을 확인합니다.

### 다시 잰 크기

2026-12-13, 저장소 main 을 빌드해서 잰 값입니다.

| 묶음                      | 크기(brotli) | 한도   |
| ------------------------- | ------------ | ------ |
| 폼 세트 — Select 판       | 29.9 kB      | 33 kB  |
| 폼 세트 — NativeSelect 판 | 4.09 kB      | 4.3 kB |
| `Select` 하나             | 27.53 kB     | —      |
| `NativeSelect` 하나       | 1.55 kB      | —      |

Select 하나가 폼 세트 대부분을 차지합니다. 처음 NativeSelect 판을 만든 날은 3.87 kB 였고, 그 뒤 컴포넌트가 바뀌며 지금은 4.09 kB 입니다.

## 정리

- Radix 컴포넌트 하나를 직접 구현해도, 같은 묶음의 다른 Radix 컴포넌트가 공용 부품을 계속 쓰면 번들은 거의 줄지 않습니다. 이번에는 0.44 kB 였습니다.
- 크기를 줄일 곳은 묶음을 소스별로 나눠 재 보고 찾는 것이 빨랐습니다. 큰 덩어리는 Radix Select 였습니다.
- 버튼으로 폼 컨트롤을 만들면 제출·검증·reset·바깥 `onChange` 를 숨긴 네이티브 input 으로 따로 맞춰야 합니다. 이 동작들은 테스트로 고정해 두어야 나중에 고치다가 깨지지 않습니다.
- 같은 날 기록에는 Tabs·Accordion·Tooltip 은 Radix 의 키보드·포커스 동작을 다시 만들어야 해서 "위험 대비 이득이 작다 — 하지 않는다" 고 적었습니다.
