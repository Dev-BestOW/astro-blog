---
pubDate: 2026-12-23
title: '주민등록번호 입력 칸 만들기 — 두 칸·가림·붙여넣기'
description: '앞 6자리와 뒷자리를 나눠 받고 다 채워도 포커스를 넘기지 않았습니다. 검증 숫자를 보지 않는 이유도 다룹니다.'
tags: ['react', 'korean', 'accessibility', 'forms']
topic: korean-ui
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 에 주민등록번호 입력 컴포넌트 [ResidentNumberInput](https://bestow-ui.com/components/resident-number-input/) 을 2026-10-23 에 넣었습니다. 흔한 입력 칸이지만, 만들면서 정할 것이 생각보다 많았습니다.

- 한 칸으로 받을까, 두 칸으로 받을까
- 앞칸을 다 채우면 뒷칸으로 포커스를 넘길까
- 하이픈까지 붙은 번호를 통째로 붙여 넣으면 어떻게 할까
- 번호가 맞는지 어디까지 확인할까

이 글은 각각을 어떻게 정했는지와 그 근거, 그리고 Firefox 에서만 실패한 붙여넣기 테스트 이야기입니다. 코드는 저장소의 `ResidentNumberInput.tsx` 에서 줄여 옮겼습니다.

## 먼저: 받아도 되는 번호인지

컴포넌트 설명 맨 끝에 이 문장을 넣었습니다.

> 주민등록번호는 법령에 근거가 있을 때만 수집할 수 있다(개인정보 보호법 제24조의2). 나이·성별만 필요하면 `digits={7}`.

[개인정보 보호법 제24조의2](https://www.law.go.kr/법령/개인정보보호법/제24조의2) ① 은 "다음 각 호의 어느 하나에 해당하는 경우를 제외하고는 주민등록번호를 처리할 수 없다" 고 적고, 첫 호가 법률·대통령령 등에서 "구체적으로 주민등록번호의 처리를 요구하거나 허용한 경우" 입니다. ③ 은 그런 경우에도 홈페이지 회원 가입 단계에서는 주민등록번호 없이 가입할 수 있는 방법을 주라고 합니다.

그래서 컴포넌트에 `digits` 옵션을 두었습니다. 기본값 13 은 번호 전체를, 7 은 생년월일 6자리와 뒷자리 첫 숫자만 받습니다. 나이와 성별만 필요한 화면이라면 7 이면 됩니다.

## 두 칸으로 나누고 뒷칸은 가린다

입력은 앞 6자리 칸과 뒷자리 칸 두 개입니다. 둘은 `role="group"` 으로 묶고, 묶음 이름은 레이블("주민등록번호"), 칸마다 "앞 6자리"·"뒤 7자리" 라는 이름을 줍니다. 뒷칸은 `type="password"` 라 화면에 가려집니다.

```tsx
<div role="group" id={baseId} aria-labelledby={labelId} className={styles.row}>
  <Input
    {...common}
    id={frontId}
    aria-label={m.residentNumberFront ?? '앞 6자리'}
    maxLength={6}
    value={current.front}
    // …
  />
  <span className={styles.separator} aria-hidden>
    -
  </span>
  <Input
    {...common}
    id={backId}
    type={digits === 13 ? 'password' : 'text'}
    aria-label={digits === 13 ? (m.residentNumberBack ?? '뒤 7자리') : (m.residentNumberBackFirst ?? '뒷자리 첫 숫자')}
    maxLength={backLength}
    // …
  />
</div>
```

두 칸에 공통으로 `inputMode="numeric"`(휴대폰 숫자 키패드)과 `autoComplete="off"` 를 줍니다.

값은 두 칸을 **따로** 들고 있습니다. 합친 13자리만 들고 있으면, 앞칸을 덜 채운 채 뒷칸에 쓴 경우 어디서 나눌지 알 수 없기 때문입니다. 이 경우는 "앞칸을 덜 채운 채 뒷칸을 써도 두 칸 값이 섞이지 않는다(제어 모드)" 라는 단위 테스트로 고정했습니다.

2026-11-05 에 macOS VoiceOver + Safari 로 직접 들어 본 기록은 이렇습니다(저장소의 스크린리더 점검표).

- 묶음에 들어가면 "대표자 주민등록번호, 그룹", 이어서 "앞 6자리, 편집"
- 뒷칸은 "뒤 7자리, 보안 텍스트"
- 앞칸을 다 채워도 포커스가 그대로

NVDA 확인은 아직 하지 않았습니다.

## 앞칸을 채워도 포커스를 넘기지 않는다

6자리를 채우면 뒷칸으로 자동으로 넘겨 주는 화면이 많습니다. BestOW UI 는 넘기지 않습니다. 사용자가 Tab 으로 직접 옮깁니다.

근거는 예고 없는 맥락 변화를 막는 기준입니다. 컴포넌트 접근성 문서에는 KWCAG 7.2.1(사용자 요구에 따른 실행)로, 코드 주석에는 WCAG 3.2.2 로 적었습니다. [WCAG 3.2.2 On Input](https://www.w3.org/WAI/WCAG22/Understanding/on-input.html)(A)은 이렇습니다.

> Changing the setting of any user interface component does not automatically cause a change of context unless the user has been advised of the behavior before using the component.

대신 반대 방향은 도와줍니다. 뒷칸이 비어 있을 때 Backspace 를 누르면 앞칸으로 갑니다. 사용자가 지우려는 의도를 키로 분명히 했을 때만 옮기는 것입니다.

```tsx
onKeyDown={(event) => {
  if (event.key === 'Backspace' && current.back === '') {
    event.preventDefault();
    frontRef.current?.focus();
  }
}}
```

## 통째로 붙여 넣으면 두 칸에 나눈다

`900101-1234567` 처럼 번호 전체를 앞칸에 붙여 넣으면, 앞칸의 `maxLength={6}` 이 잘라서 앞 6자리만 남습니다. 그래서 `onPaste` 에서 먼저 가로챕니다.

```tsx
onPaste={(event) => {
  // 번호를 통째로(하이픈 포함) 붙여 넣으면 두 칸에 나눈다 — maxLength 가 자르기 전에 가로챈다
  const pasted = onlyDigits(event.clipboardData.getData('text'));
  if (pasted.length <= 6) return;
  event.preventDefault();
  update(split(pasted));
}}
```

숫자가 6자리 이하면 브라우저 기본 동작에 맡기고, 그보다 길 때만 막고 나눕니다.

### Firefox 에서만 실패한 E2E

소개 사이트의 데모에서 이 동작을 E2E 로 확인합니다. 실제 클립보드는 브라우저마다 권한이 달라서, 붙여넣기 이벤트를 직접 만들어 보냈습니다. 처음 코드는 이랬습니다.

```ts
const data = new DataTransfer();
data.setData('text/plain', '900101-1234567');
document.activeElement?.dispatchEvent(
  new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
);
```

2026-11-15 CI 의 Firefox 에서 이 테스트가 실패했습니다. 이벤트는 갔지만 `clipboardData` 의 값이 비어 있었습니다. 그래서 일반 `Event` 를 만들고 `clipboardData` 를 속성으로 붙이는 방식으로 바꿨습니다.

```ts
await front.evaluate((input) => {
  const data = new DataTransfer();
  data.setData('text/plain', '900101-1234567');
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: data });
  input.dispatchEvent(event);
});
```

이 글을 쓰며(2026-12-13) 빈 입력 칸 하나만 있는 쪽에서 두 방식을 다시 견줬습니다. `paste` 핸들러에서 `clipboardData.getData('text')` 가 돌려준 값입니다.

| 브라우저                        | `ClipboardEvent` 생성자 | `Event` + `defineProperty` |
| ------------------------------- | ----------------------- | -------------------------- |
| Chrome 159 (macOS)              | `"900101-1234567"`      | `"900101-1234567"`         |
| Firefox 157 (Playwright, macOS) | `""`                    | `"900101-1234567"`         |

CI(Linux) 에서 본 것과 같은 결과가 macOS 의 Firefox 에서도 나왔습니다. 생성자에 넘긴 `clipboardData` 를 믿고 테스트를 쓰면 Firefox 에서는 빈 붙여넣기가 됩니다.

## 번호 확인은 어디까지

`isValidResidentNumber` 는 두 가지만 봅니다.

1. 숫자가 13자리인지
2. 앞 6자리가 실제로 있는 날짜인지 — 세기는 뒷자리 첫 숫자로 정합니다(1·2 는 1900년대, 3·4 는 2000년대, 5·6 은 1900년대·7·8 은 2000년대 외국인, 9·0 은 1800년대)

**마지막 검증 숫자는 일부러 보지 않습니다.** 인터넷에 도는 "주민번호 검증 공식" 은 뒷자리가 정해진 규칙으로 만들어지던 때의 공식입니다. 행정안전부는 [2020-05-25 주민등록법 시행규칙 개정안 입법예고](https://www.korea.kr/briefing/policyBriefingView.do?newsId=148872723)에서 이렇게 밝혔습니다.

> 오는 10월부터 주민등록번호를 신규로 부여받거나 변경하는 경우 뒷자리는 성별 표시 첫 자리를 제외하고 6자리의 임의번호를 부여받게 된다.

지금 [주민등록법 시행규칙 제2조](https://www.law.go.kr/법령/주민등록법시행규칙/제2조)는 "생년월일ㆍ성별 등을 표시할 수 있는 13자리의 숫자로 부여한다" 고만 적고, 개정 날짜에 2020. 10. 5. 가 있습니다. 임의번호에는 예전 공식이 맞는다는 보장이 없으니, 그 공식으로 막으면 올바른 번호를 틀렸다고 할 수 있습니다. 실제로 있는 번호인지는 입력 칸이 아니라 본인확인 기관 조회로 확인할 일입니다.

다 채웠는데 날짜가 없는 날이면(예: `900230`, 2월 30일) 오류를 보여 줍니다. 입력이 멈춘 뒤 0.8초 뒤에 `role="status"` 로 알립니다. 입력과 같은 순간에 바뀐 알림을 스크린리더가 놓치는 문제 때문인데, 자세한 내용은 [스크린리더 알림 타이밍](/posts/screen-reader-live-region-timing/) 글에 있습니다.

## 테스트로 고정한 것

컴포넌트 단위 테스트 9개가 위의 결정을 하나씩 고정합니다(2026-12-13 다시 돌려 모두 통과).

- 묶음 이름은 레이블, 두 칸은 각자 이름을 갖고 뒷칸은 가린다(password)
- 두 칸에 입력하면 숫자만 합친 값과 유효 여부를 알리고, 앞칸을 채워도 포커스는 옮기지 않는다
- 13자리를 앞칸에 붙여 넣으면 두 칸에 나눈다(하이픈이 있어도)
- 앞칸을 덜 채운 채 뒷칸을 써도 두 칸 값이 섞이지 않는다(제어 모드)
- 뒷칸이 비었을 때 Backspace 는 앞칸으로 간다
- 다 채웠는데 생년월일이 없는 날이면 오류를 보여 주고 늦춰서 알린다
- 덜 채운 채 묶음을 벗어나면 "13자리를 모두 입력해 주세요", 앞칸 → 뒷칸 이동은 벗어난 것이 아니다
- `digits={7}` 은 생년월일 + 뒷자리 첫 숫자만 받는다(뒷칸은 가리지 않음)
- `name` 이 있으면 숫자만 있는 값을 숨긴 input 으로 제출하고, `focusField(id)` 는 앞칸으로 간다

번호를 읽고 확인하는 함수(`parseResidentNumber`·`isValidResidentNumber`·`formatResidentNumber`)는 `@bestow-ui/korean-utils` 에 따로 있습니다. 사용법은 [주민등록번호 함수 문서](https://bestow-ui.com/korean-utils/resident-number/)에 있습니다.
