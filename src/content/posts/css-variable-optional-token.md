---
pubDate: 2026-12-11
title: 'CSS 변수 기본값을 breaking 없이 바꾸기 — 선택 토큰'
description: '입력 칸 테두리 대비 1.3:1 을 고치려고 정의하지 않은 변수와 fallbackVar 로 미리 켜고 2.0 에 바꾼 과정입니다.'
tags: ['css', 'design-system', 'accessibility']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

디자인 시스템의 기본값이 틀렸다는 것을 알게 되면 바로 고치고 싶습니다. 하지만 기본값을 바꾸면 그 라이브러리를 쓰는 **모든 화면이 바뀝니다.** 버전 규칙(semver)으로 보면 이건 major 변경입니다. 다음 major 까지 기다리는 동안에도 고친 값을 쓰고 싶은 사람에게 길을 열어 주는 방법을 정리합니다.

## 문제: 입력 칸 테두리가 거의 보이지 않았다

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 1.x 의 입력 칸 테두리는 흰 배경에서 대비가 **1.3:1** 이었습니다. 체크박스·라디오 같은 체크 컨트롤의 테두리도 2.07:1 이었습니다. WCAG 1.4.11(비텍스트 대비)은 입력 칸의 경계처럼 "무엇인지 알아보는 데 필요한 그래픽" 에 3:1 이상을 요구합니다. 둘 다 미달입니다.

원인은 토큰 구조에 있었습니다. 입력 칸이 카드·표·구분선과 같은 `border.default` 토큰을 쓰고 있었습니다. 구분선은 옅어야 보기 좋지만 입력 칸 경계는 진해야 합니다. 한 토큰이 두 역할을 하고 있었던 것입니다.

그래서 입력 칸 전용 토큰을 따로 두기로 했습니다.

- `color.border.input` — 입력 칸 테두리
- `color.border.inputHover` — 마우스를 올렸을 때
- `color.border.control` — 체크박스·라디오 테두리, 꺼진 Switch 트랙

문제는 이 토큰에 **처음부터 진한 기본값을 주면** 1.x 사용자 화면이 바로 바뀐다는 점입니다.

## 방법: CSS 변수를 정의하지 않고 쓴다

새 토큰을 "선택 토큰" 으로 냈습니다. **CSS 변수를 정의하지 않고**, 쓰는 곳에서 기존 토큰을 대체값으로 둡니다. vanilla-extract 의 `fallbackVar` 를 썼습니다(1.5 당시 실제 코드).

```ts
import { fallbackVar } from '@vanilla-extract/css';
import { vars } from '../theme/contract.css';

// 선택 토큰(contract.css.ts 의 optionalTokens) — 지정하지 않으면 기존 토큰을 따른다
// 입력 칸 테두리: border.input·inputHover → border.default·border.strong
export const inputBorderColor = fallbackVar(vars.color.border.input, vars.color.border.default);
export const inputBorderHoverColor = fallbackVar(vars.color.border.inputHover, vars.color.border.strong);
// 체크 컨트롤(Checkbox·Radio·Switch 꺼짐·Stepper 예정 단계): border.control → border.strong
export const controlBorderColor = fallbackVar(vars.color.border.control, vars.color.border.strong);
```

CSS 로는 이렇게 나옵니다.

```css
border-color: var(--bestow-color-border-input, var(--bestow-color-border-default));
```

`--bestow-color-border-input` 이 어디에도 정의되지 않았으면 쉼표 뒤의 대체값, 즉 기존 `border.default` 를 씁니다. 그래서 **아무것도 하지 않은 1.x 사용자의 화면은 픽셀 하나 바뀌지 않습니다.** 진한 테두리를 원하는 사람은 그 변수만 정의하면 됩니다.

토큰 계약에서는 이 세 토큰의 CSS 변수 이름만 만들고, `:root` 와 라이트·다크 테마에는 값을 넣지 않았습니다(줄인 코드).

```ts
const optionalTokens = { color: { border: { input: '', inputHover: '', control: '' } } };
const requiredVars = createGlobalThemeContract(toContract(lightTokens), varName);
const optionalVars = createGlobalThemeContract(toContract(optionalTokens), varName);

// ThemeProvider 없이 사용해도 라이트 테마 값이 적용되도록 :root 에 기본값을 둔다. (선택 토큰은 정의하지 않는다)
createGlobalTheme(':root', requiredVars, lightTokens);
```

### 왜 `:root` 에 `var(--…default)` 로 정의하지 않았나

얼핏 보면 `:root { --bestow-color-border-input: var(--bestow-color-border-default); }` 로 정의해도 같은 결과일 것 같습니다. 하지만 이러면 **화면 일부에서 `border.default` 를 바꾼 사용자**의 설정이 입력 칸에 닿지 않습니다.

CSS 사용자 정의 속성 안의 `var()` 는 **그 속성이 정의된 요소에서** 값이 정해지고, 자식은 그 결과값을 물려받습니다. `:root` 에서 `--input` 이 이미 회색으로 정해졌으니, 아래쪽 어떤 영역에서 `--default` 를 파랑으로 바꿔도 그 영역의 `--input` 은 여전히 `:root` 에서 정해진 회색입니다. 반대로 쓰는 곳에서 `var(--input, var(--default))` 로 두면 대체값을 **쓰는 요소에서** 풀기 때문에, 그 영역에서 바꾼 `--default` 를 따라갑니다. 1.x 에서 하던 덮어쓰기가 계속 동작해야 했으므로 이 방법을 골랐습니다.

## 미리 켜는 묶음과 2.0

선택 토큰만 두면 사용자가 색을 직접 골라야 합니다. 그래서 2.0 의 기본값과 같은 값을 담은 묶음 `strongInputBorders` 를 함께 냈습니다. 한 줄로 미리 켭니다.

```ts
createTheme(strongInputBorders); // 브랜드 테마와 함께면 createTheme(brand, strongInputBorders)
```

순서는 이렇게 됐습니다.

1. **1.4.0 (minor)** — `border.input`·`inputHover` 선택 토큰과 `strongInputBorders`
2. **1.5.0 (minor)** — `border.control` 선택 토큰
3. **2.0.0 (major)** — 세 토큰에 진짜 기본값을 주고, 대체값(`fallbackVar`)을 걷어냄

2.0 기본값은 다음과 같습니다(마이그레이션 문서의 표).

|                       | 1.x 기본                         | 2.0 기본                  |
| --------------------- | -------------------------------- | ------------------------- |
| 라이트 테두리 / hover | gray300(흰 배경 1.3:1) / gray500 | gray600(5.18:1) / gray700 |
| 다크 테두리 / hover   | gray700(2.18:1) / gray500        | gray500(8.57:1) / gray300 |
| 라이트 체크 컨트롤    | gray500(2.07:1)                  | gray600(5.18:1)           |

마이그레이션 문서에는 **`border.default` 를 덮어썼던 사용자**를 위한 안내를 따로 넣었습니다. 1.x 에서는 입력 칸이 그 토큰을 따랐지만 2.0 부터는 따로 정해진 값이 있어서, 입력 칸 색도 바꾸려면 새 세 토큰을 함께 지정해야 합니다. 2.0 으로 올려도 예전 모양을 원하면 1.x 값을 그대로 넣을 수 있게 값도 적어 두었습니다.

## 함정: 묶음 하나가 토큰 전체를 끌고 왔다

`strongInputBorders` 를 처음에는 tokens 패키지의 색 팔레트에서 `palette.gray[600]` 처럼 값을 읽어 만들었습니다. 그런데 번들 크기 검사에서 ThemeProvider·Button 정도만 쓰는 "앱 기본" 조합이 **3.37 kB → 3.83 kB** 로 늘어 한도를 넘었습니다. 이 묶음을 쓰지 않는 앱인데도 그랬습니다.

모듈 최상위에서 **import 한 객체의 속성을 읽으면**(`palette.gray[600]`), 번들러는 그 읽기에 부작용이 없다고 장담하지 못해 팔레트 객체 전체를 남깁니다. `/* @__PURE__ */` 표시도 함수 호출에만 붙일 수 있어서 속성 읽기에는 소용이 없습니다. 결국 tokens 패키지의 색 전체가 딸려 왔습니다.

그래서 값을 문자열로 직접 적고, 팔레트와 같은 값인지는 **단위 테스트로 확인**하게 바꿨습니다. 값이 어긋나면 테스트가 잡고, 번들에는 문자열 몇 개만 남습니다(1.4.0 실제 코드).

```ts
// 색은 palette 를 import 하지 않고 값으로 적는다 — `palette.gray[600]` 같은 속성 읽기는 번들러가 지우지 못해,
// 이 값을 쓰지 않는 앱에도 tokens 전체가 딸려 왔다("앱 기본" +460 B). palette 와 같은지는 presets.test.ts 가 확인한다.
export const strongInputBorders: ThemeInput = /* @__PURE__ */ Object.freeze({
  // 라이트: gray600 / gray700 — 흰 배경 5.18:1, bg.subtle(gray50) 4.91:1
  light: { color: { border: { input: '#666e76', inputHover: '#495057' } } },
  // 다크: gray500 / gray300 — gray600 은 bg.subtle(gray900) 위에서 2.98:1 이라 한 단계 밝게. bg.default 8.57:1, bg.subtle 7.43:1
  dark: { color: { border: { input: '#adb5bd', inputHover: '#dee2e6' } } },
});
```

다크에서 gray600 이 아니라 gray500 을 고른 것도 주석에 남겼습니다. 흰 배경 기준으로만 고르면 다크의 옅은 배경(`bg.subtle`) 위에서 3:1 을 넘지 못했습니다.

## 정리

- 기본값을 바꾸고 싶지만 major 가 아직이라면, 새 토큰을 **CSS 변수를 정의하지 않은 선택 토큰**으로 내고 쓰는 곳에서 `var(--new, var(--old))` 로 기존 토큰을 따르게 합니다. 기존 화면은 그대로입니다.
- 대체값을 `:root` 에 `var()` 로 정의하면 하위 영역의 덮어쓰기를 따라가지 못합니다. **쓰는 곳에서** 대체값을 둡니다.
- 다음 major 의 기본값과 같은 묶음을 함께 내면 미리 켜 볼 수 있고, major 때 바뀌는 화면을 사용자가 미리 확인할 수 있습니다.
- 모듈 최상위에서 import 한 객체의 속성을 읽으면 트리 셰이킹이 그 객체 전체를 남깁니다. 값으로 적고 테스트로 맞춥니다.
