---
pubDate: 2026-12-12
title: 'React 커스텀 입력이 form.reset() 에 반응하지 않을 때'
description: '상태로 값을 드는 컴포넌트는 초기화 버튼이 닿지 않습니다. reset 이벤트 구독, 제어·비제어 구분, 폼 공통 계약 테스트로 고친 기록입니다.'
tags: ['react', 'forms', 'testing']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

`<form>` 의 `reset()` 은 브라우저가 폼 안의 입력을 처음 값으로 되돌리는 기능입니다. `<button type="reset">` 을 누르거나 코드에서 `form.reset()` 을 부르면 됩니다. 일반 `<input>` 은 아무것도 하지 않아도 돌아옵니다.

그런데 React 로 만든 입력 컴포넌트는 그렇지 않을 수 있습니다. React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 를 점검하다 이 문제를 발견했고, 폼 컴포넌트 14개를 한꺼번에 고쳤습니다.

## 증상: 초기화를 눌러도 남아 있는 값

재현은 이렇습니다. 한 폼 안에 일반 텍스트 칸(TextField)과 전화번호 칸(PhoneNumberInput)·금액 칸(AmountInput)·날짜 칸(DatePicker)을 두고, 모두 입력한 뒤 초기화 버튼을 누릅니다.

- TextField: 비워짐
- PhoneNumberInput·AmountInput·DatePicker: **화면에도 그대로, 폼 제출 값(`FormData`)에도 그대로**

## 원인: 값의 주인이 브라우저가 아니다

TextField 는 네이티브 `<input>` 이 값을 듭니다. 브라우저가 reset 때 그 값을 되돌립니다.

전화번호 칸은 다릅니다. `010-1234-5678` 처럼 하이픈을 넣어 보여 주면서 바깥(`onValueChange`)에는 `01012345678` 을 넘기려고, **원본 값을 React 상태로 들고** 화면 글자를 그 상태로 만듭니다. 날짜 칸은 고른 날짜를 상태로 들고, 폼 제출용 숨긴 `<input type="hidden">` 의 값도 그 상태로 채웁니다. 브라우저의 reset 은 React 상태를 모르므로, 상태가 그대로 남습니다.

값을 상태로 드는 컴포넌트는 생각보다 많았습니다. 서식이 붙는 입력, 날짜, Combobox, 여러 개 고르는 CheckboxGroup, 약관 동의, 파일 첨부, Slider 처럼 span 으로 그린 컨트롤이 모두 그랬습니다. Switch 는 reset 을 따로 처리하고 있었지만, 뒤에서 볼 제어 모드 문제가 있었습니다. 고친 컴포넌트는 모두 14개였습니다.

## 고친 방법: 가장 가까운 form 의 reset 이벤트를 듣는다

`form.reset()` 은 `reset` 이벤트를 냅니다. 컴포넌트가 자기를 감싼 form 을 찾아 그 이벤트를 듣고, 처음 값으로 돌아가면 됩니다. 컴포넌트마다 같은 코드를 쓰지 않게 hook 으로 뺐습니다(실제 코드).

```ts
/**
 * 감싸는 form 이 reset 될 때 onReset 을 부른다. 안에서 상태로 값을 드는 컴포넌트는 네이티브 reset 이 닿지 않는다.
 * 비제어 모드는 처음 값으로 돌아가고, 제어 모드는 값을 건드리지 않는다.
 */
export function useFormReset(ref: RefObject<Element | null>, onReset: () => void) {
  // form 은 마운트 때 한 번 찾으므로 최신 함수를 ref 로 부른다
  const latest = useRef(onReset);
  useEffect(() => {
    latest.current = onReset;
  });

  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return;
    const handleReset = () => latest.current();
    form.addEventListener('reset', handleReset);
    return () => form.removeEventListener('reset', handleReset);
  }, [ref]);
}
```

쓰는 쪽은 짧습니다. 라디오 묶음의 예입니다(실제 코드).

```ts
useFormReset(rootRef, () => {
  if (isControlled) return;
  const next = defaultValue ?? '';
  setInnerValue(next);
  if (next !== current) onValueChange?.(next);
});
```

### 제어 모드는 건드리지 않는다

여기서 중요한 결정이 하나 있었습니다. **제어 모드**(`value` 를 부모가 넘기는 경우)에서는 reset 때 아무것도 하지 않습니다.

제어 모드에서 값의 주인은 부모입니다. 부모가 "처음 값" 이 무엇인지 알고, 되돌릴지도 부모가 정합니다. 컴포넌트가 마운트 때 본 값을 "처음 값" 이라 여기고 알리면, 부모의 상태와 다른 값을 멋대로 보내는 셈입니다.

이건 react-hook-form 과 함께 쓸 때 실제로 일어나는 상황입니다. react-hook-form 7.90 의 소스를 보면 `reset()` 을 **값 없이** 부를 때, `register` 로 연결한 HTML 요소가 있으면 그 요소의 `closest('form').reset()` 을 부릅니다. `reset({ … })` 처럼 값을 넘기면 부르지 않습니다. 실험으로도 확인했습니다. 그러니 `register` 한 일반 칸과 `Controller` 로 연결한 커스텀 입력이 한 폼에 있으면, "되돌리기" 버튼의 `reset()` 이 커스텀 입력에 reset 이벤트를 보냅니다.

1.x 의 Switch 는 바로 이 경우에 마운트 때 본 값을 `onCheckedChange` 로 알렸습니다. 같은 동작을 흉내 낸 컴포넌트로 실험해 보니, 7.90 에서는 react-hook-form 이 그 뒤에 자기 값을 다시 맞춰 최종 값은 맞았습니다. 하지만 그 사이에 **틀린 값으로 `onChange` 가 한 번 불립니다.** 값을 지켜보는 코드(자동 저장, 다른 칸 갱신)가 있으면 그 틀린 값에 반응합니다. 그래서 제어 모드에서는 알리지 않게 고쳤습니다.

## 다시 깨지지 않게: 폼 공통 계약 테스트

14개를 고치고 나니 걱정이 생겼습니다. 다음에 만드는 폼 컴포넌트가 또 빠뜨리면 어떻게 할까요. 그래서 컴포넌트마다 테스트를 따로 쓰지 않고, **"네이티브 입력처럼 동작한다" 는 계약**을 표 하나로 검사하게 했습니다.

표에는 컴포넌트와, 그 값을 처음과 다르게 바꾸는 조작을 적습니다(실제 코드 일부).

```tsx
const cases: Case[] = [
  { name: 'TextField', element: <TextField label="칸" name="f" />, change: typeInto('칸', '글자') },
  {
    name: 'RadioGroup',
    element: <RadioGroup label="칸" name="f" options={options} defaultValue="a" />,
    change: clickOn('radio', '나'),
  },
  // … 값을 받는 폼 컴포넌트 전부
];
```

그리고 모든 칸에 같은 검사를 합니다. 비교하는 것은 **화면과 제출 값을 함께 담은 스냅숏**입니다. 숨긴 input 만 돌아오고 보이는 칸이 남는 경우도 잡기 위해서입니다(실제 코드).

```tsx
describe.each(cases)('폼 계약 — $name', ({ element, change }) => {
  it('form.reset() 이면 화면과 제출 값이 처음으로 돌아간다', async () => {
    const user = userEvent.setup();
    render(<form>{element}</form>);
    const initial = state();

    await change(user);
    expect(state(), '테스트가 값을 바꾸지 못했다').not.toBe(initial);

    await user.tab();
    act(() => form().reset());
    expect(state()).toBe(initial);

    // 내부 상태도 돌아왔다면 같은 조작이 다시 먹는다 (화면만 돌아오고 상태가 남으면 여기서 바뀌지 않는다)
    await change(user);
    expect(state()).not.toBe(initial);
  });
});
```

세 군데가 핵심입니다.

1. **조작 뒤 값이 바뀌었는지 먼저 확인합니다.** 조작이 실패해 아무것도 안 바뀌었으면 reset 검사는 의미 없이 통과합니다.
2. reset 뒤 화면·제출 값이 처음과 같은지 봅니다.
3. **같은 조작을 한 번 더 해서 다시 바뀌는지** 봅니다. 화면만 돌아오고 내부 상태가 남아 있으면, 같은 값을 다시 고를 때 "이미 그 값" 이라며 아무 일도 일어나지 않습니다. 이 마지막 단계가 없으면 그런 버그를 놓칩니다.

같은 표로 `<fieldset disabled>` 안에서는 조작할 수 없고 제출되지 않는지도 검사합니다.

### 표에서 빠진 컴포넌트를 찾는 테스트

표 방식의 약점은 **표에 넣는 것을 잊는 것**입니다. 그래서 컴포넌트 소스 폴더를 읽어, props 에 `name?:` 이 있는(=폼에 제출되는) 컴포넌트가 표에 다 있는지 확인하는 테스트를 하나 더 두었습니다(실제 코드).

```ts
const withName = readdirSync(root).filter((name) => {
  if (name === 'Avatar') return false; // 사람 이름 — 폼 필드가 아니다
  try {
    return /\bname\?:/.test(readFileSync(resolve(root, name, `${name}.tsx`), 'utf8'));
  } catch {
    return false;
  }
});
expect(withName.filter((name) => !cases.some((c) => c.name === name))).toEqual([]);
```

새 폼 컴포넌트를 만들고 표에 넣지 않으면 이 테스트가 실패합니다. 처음 만들 때 22개였던 표는 지금 38개입니다.

그리고 이 테스트가 정말 버그를 잡는지는 **구현을 일부러 망가뜨려서** 확인했습니다. reset 처리를 하나씩 지운 6가지 경우에서 모두 실패했습니다.

## 정리

- 값을 React 상태로 드는 입력은 `form.reset()` 이 닿지 않습니다. 감싼 form 의 `reset` 이벤트를 들어 처음 값으로 돌아갑니다.
- **비제어 모드만** 되돌리고 바뀌었으면 알립니다. 제어 모드는 값의 주인인 부모에게 맡깁니다.
- react-hook-form 의 `reset()` 은 값 없이 부르면 `register` 한 요소의 form 에 `form.reset()` 을 부릅니다(7.90 소스·실험). 함께 쓰는 커스텀 입력은 이 이벤트를 받게 됩니다.
- 폼 컴포넌트가 많다면 컴포넌트마다 테스트를 쓰는 대신 **계약을 표 하나로** 검사하고, 표에서 빠진 컴포넌트를 찾는 테스트를 함께 둡니다.
