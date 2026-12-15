---
pubDate: 2026-12-16
title: 'React as prop 타입 — 기존 코드를 깨지 않는 다형성'
description: 'as="time" 의 dateTime 이 타입 오류이던 컴포넌트를 오버로드 두 개로 고치며 1.x 호환을 지킨 방법입니다.'
tags: ['typescript', 'react', 'design-system']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

레이아웃·글자 컴포넌트에는 흔히 `as` prop 이 있습니다. 같은 스타일로 다른 HTML 요소를 그리는 기능입니다. `<Typography as="time">`, `<Card as="a">`, `<Stack as="ul">` 처럼 씁니다. 의미에 맞는 요소를 고를 수 있어 접근성에도 중요합니다.

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 1.x 에서는 이 `as` 가 **화면에서는 동작하는데 타입이 막는** 상태였습니다. 기존 사용자 코드를 하나도 깨지 않고 타입을 고친 방법을 정리합니다.

## 문제: 고른 요소의 속성을 쓸 수 없었다

1.x 의 Card 타입은 이랬습니다(줄인 코드).

```tsx
export interface CardProps extends HTMLAttributes<HTMLElement> {
  variant?: 'outline' | 'elevated' | 'soft';
  /** 렌더링할 요소 (기본 div). 목록이면 li, 독립된 콘텐츠면 article 등 */
  as?: ElementType;
}

export const Card = forwardRef<HTMLElement, CardProps>(function Card({ as: Component = 'div', ...rest }, ref) {
  return <Component ref={ref} {...rest} />;
});
```

props 는 언제나 `HTMLAttributes<HTMLElement>` 입니다. 그래서 `as` 로 무엇을 고르든 모든 요소에 공통인 속성만 받습니다.

```tsx
<Typography as="time" dateTime="2026-11-04">11월 4일</Typography> // ❌ dateTime 이 없다
<Card as="a" href="/orders">주문</Card>                           // ❌ href 가 없다
<Card as={Link} href="/" prefetch>홈</Card>                         // ❌ prefetch 가 없다
```

실행하면 잘 됩니다. 나머지 props 를 그대로 넘기니까요. 그래서 사용자는 `// @ts-ignore` 를 붙이거나 다른 요소로 감싸야 했습니다.

## 흔한 해법과 걸림돌

잘 알려진 해법은 `as` 를 제네릭으로 받아 그 요소의 props 를 고르는 것입니다.

```tsx
type Props<C extends ElementType> = { as?: C } & ComponentPropsWithRef<C>;
```

그런데 이 타입으로 바꾸면 **1.x 에서 통과하던 코드가 타입 오류가 될 수 있습니다.** 예를 들어 이런 코드입니다.

```tsx
const ref = useRef<HTMLElement>(null);
<Stack as="ul" ref={ref} />; // 1.x: 통과 / 제네릭: ref 는 HTMLUListElement 여야 한다며 오류
```

```tsx
<Card as={FakeLink} />; // 1.x: 통과 / 제네릭: FakeLink 의 필수 prop href 가 없다며 오류
```

타입이 더 정확해진 것이니 옳은 오류이긴 합니다. 하지만 사용자 입장에서는 라이브러리를 올렸더니 **빌드가 깨진 것**이고, 버전 규칙으로는 major 변경입니다. 다음 major(2.0)에 넣을 계획이었지만, 호환을 지킬 수 있다면 minor 로 먼저 내고 싶었습니다.

## 해법: 시그니처 두 개를 겹친다

TypeScript 는 함수에 시그니처(오버로드)가 여러 개면 **위에서부터 차례로** 맞춰 봅니다. 하나라도 맞으면 통과합니다. 이걸 이용해 두 시그니처를 겹쳤습니다(실제 코드).

```ts
export interface PolymorphicComponent<Props, RefElement, Base = HTMLAttributes<HTMLElement>> {
  <C extends ElementType>(
    props: { as: C } & Omit<Props, keyof Base | 'as'> &
      Omit<ComponentPropsWithRef<C>, Exclude<keyof Props, keyof Base>>,
  ): ReactElement | null;
  (props: Props & RefAttributes<RefElement>): ReactElement | null;
  displayName?: string;
}
```

1. **첫 번째**: `as` 가 있으면 그 요소·컴포넌트의 props 와 ref 를 따릅니다. `as="time"` 이면 `dateTime`, `as={Link}` 면 `href`·`prefetch` 를 받습니다.
2. **두 번째**: 1.x 와 똑같은 타입입니다. 첫 번째가 맞지 않으면 여기서 한 번 더 확인합니다.

그래서 앞의 두 예(`useRef<HTMLElement>` 를 `as="ul"` 에 넘기기, 필수 props 를 빠뜨린 `as={FakeLink}`)는 첫 번째에서 걸리지만 두 번째에서 통과합니다. **1.x 에서 통과하던 코드는 두 번째 시그니처가 그대로 받아 주니 계속 통과합니다.**

### 고유 prop 이 이긴다

첫 시그니처의 `Omit` 두 개는 이름이 겹칠 때를 위한 것입니다. `Base` 는 컴포넌트가 물려받은 HTML 속성 타입입니다. `Props` 에서 그것을 뺀 나머지가 컴포넌트 **고유 props** 입니다(`variant`, `padding` 등). 고유 props 와 같은 이름의 속성은 `as` 요소 쪽에서 지웁니다.

Typography 의 `color` 가 그런 경우입니다. HTML 의 `color` 속성은 아무 문자열이나 받지만, Typography 의 `color` 는 정해진 값(`'danger'` 등)만 받습니다. 그래서 Typography 는 `Base` 에서 `color` 를 빼고 넘깁니다(실제 코드).

```tsx
}) as PolymorphicComponent<TypographyProps, HTMLElement, Omit<HTMLAttributes<HTMLElement>, 'color'>>;
```

### 컴포넌트 쪽은 한 줄

컴포넌트 구현은 바꾸지 않았습니다. `forwardRef` 결과를 이 타입으로 단언하는 한 줄만 붙였습니다(실제 코드).

```tsx
export const Card = /* @__PURE__ */ forwardRef<HTMLElement, CardProps>(function Card(
  { variant, padding, as: Component = 'div', className, ...rest },
  ref,
) {
  return <Component ref={ref} className={cx(styles.card({ variant, padding }), className)} {...rest} />;
}) as PolymorphicComponent<CardProps, HTMLElement>;
```

Stack·Card·Grid·Typography·Container·VisuallyHidden 여섯 컴포넌트에 같은 한 줄을 붙였습니다. 실행되는 코드는 그대로이니 번들 크기와 화면도 그대로입니다.

### 마지막 시그니처가 1.x 라서 생기는 이점

`ComponentProps<typeof Card>` 처럼 컴포넌트에서 props 타입을 꺼내는 유틸리티는 시그니처가 여러 개면 **마지막 것**으로 추론합니다. 마지막이 1.x 타입이므로, 사용자가 이렇게 꺼내 쓰던 타입도 1.x 와 같습니다. 순서를 거꾸로 두었다면 이 타입이 제네릭 쪽으로 바뀌어 또 다른 호환 문제가 생겼을 것입니다.

Storybook 의 자동 문서(react-docgen)가 만드는 props 표도 바뀌기 전과 같은지 확인했습니다.

## 타입을 테스트하기

타입이 맞는지는 실행해서는 알 수 없습니다. `// @ts-expect-error` 를 썼습니다. 이 주석이 붙은 줄에 **타입 오류가 없으면** `tsc` 가 실패합니다. 그래서 "막아야 하는 코드" 를 테스트로 적을 수 있습니다(실제 코드).

```tsx
it('잘못된 속성은 막는다', () => {
  // @ts-expect-error dateTime 은 문자열
  void (<Typography as="time" dateTime={20261104} />);
  // @ts-expect-error div 에는 href 가 없다
  void (<Card href="/a" />);
  // @ts-expect-error 없는 prop
  void (<Card as={FakeLink} href="/a" unknownProp />);
});

it('고유 prop 이 as 요소의 같은 이름 속성보다 우선한다 — Typography color', () => {
  // @ts-expect-error 'red' 는 Typography color 가 아니다
  void (<Typography as="span" color="red" />);
  void (<Typography as="span" color="danger" />);
});
```

반대로 "통과해야 하는 코드" 도 적었습니다. 1.x 호환 테스트가 특히 중요합니다(실제 코드).

```tsx
it('1.x 에서 통과하던 코드는 그대로 통과한다', () => {
  function Legacy() {
    const ref = useRef<HTMLElement>(null);
    return (
      <>
        <Stack as="ul" ref={ref} />
        <Card as={FakeLink} />
        <Typography variant="h2" ref={ref} />
      </>
    );
  }
  render(<Legacy />);
  const props: ComponentProps<typeof Stack> = { gap: 4, as: 'section' };
  const element: ComponentRef<typeof Card> | null = null as HTMLElement | null;
  expect(props.gap).toBe(4);
  expect(element).toBeNull();
});
```

같은 파일에서 `render` 로 실제로 그려, `as="time"` 의 `dateTime` 이 DOM 에 `datetime` 속성으로 들어가는지도 확인합니다. 타입은 맞는데 실행에서 속성이 빠지는 일을 막기 위해서입니다.

## 정리

- `as` prop 의 정확한 타입은 제네릭으로 만들 수 있지만, 그대로 바꾸면 **기존 코드가 타입 오류**가 될 수 있습니다.
- 정확한 제네릭 시그니처 뒤에 **기존 타입 시그니처를 하나 더** 두면, 새 코드는 정확한 타입을 받고 기존 코드는 기존 타입으로 통과합니다.
- 시그니처 순서가 중요합니다. `ComponentProps<typeof X>` 는 마지막 시그니처로 추론하므로, 기존 타입을 마지막에 둡니다.
- 타입은 `@ts-expect-error` 로 "막아야 하는 코드" 와 "통과해야 하는 코드" 를 함께 테스트합니다.
