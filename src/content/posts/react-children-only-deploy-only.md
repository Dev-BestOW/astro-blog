---
pubDate: 2026-12-29
title: '배포에서만 난 React.Children.only 에러 원인'
description: '로컬과 CI는 통과했는데 Pages 배포만 실패했습니다. 서버 컴포넌트가 자식을 지연 참조로 보내는 경우를 다룹니다.'
tags: ['react', 'nextjs', 'server-components', 'debugging']
topic: react-design-system
series: 'BestOW UI 만들기'
---

2026-12-20, [BestOW UI](https://bestow-ui.com/) 소개 사이트의 PR 을 머지했더니 GitHub Pages 배포가 `React.Children.only` 에러로 실패했습니다. 그 PR 은 첫 화면의 구조화 데이터에 작성자를 더한 것이었고, 로컬 빌드와 CI 는 모두 통과한 상태였습니다.

## 에러가 난 곳

`Button` 에는 자식 요소(라우터 링크 등)에 버튼 모양을 입히는 `asChild` 가 있습니다. Radix Slot 을 쓰면 번들이 늘어서, 필요한 것만 직접 합치는 방식으로 만들었습니다(줄인 코드).

```tsx
if (asChild) {
  const child = Children.only(children) as SlotChild;
  return cloneElement(child, { ...rest, className }, content(child.props.children));
}
```

`children` 이 React 요소 하나라고 가정한 코드입니다.

## 요소가 아니라 지연 참조가 온다

서버 컴포넌트가 클라이언트 컴포넌트에 넘긴 자식은 React Flight 를 거칩니다. 이때 자식이 요소 그대로가 아니라 **지연 참조(`react.lazy`)** 로 도착할 수 있습니다. Next.js 16.4.6 에 들어 있는 Flight 서버 코드에는 이런 줄이 있습니다.

```js
if (3200 < serializedSize) return deferTask(request, task);
```

지금까지 직렬화한 크기가 3,200 을 넘으면 그 뒤의 요소를 따로 떼어 보냅니다. 받는 쪽에서 그 자리는 lazy 객체이고, `Children.only` 는 이것을 요소로 보지 않아 예외를 던집니다.

그러니 같은 코드라도 **그 앞에 서버 데이터가 얼마나 있느냐**에 따라 되기도 하고 안 되기도 합니다.

## 왜 배포에서만 났나

배포 빌드에만 있는 값이 하나 있었습니다. 방문 통계 토큰입니다. 토큰이 있을 때만 통계 스크립트를 넣기 때문에, 로컬·CI 빌드에는 스크립트가 없습니다.

```tsx
const token = process.env.CF_WEB_ANALYTICS_TOKEN;
if (!token) return null;
```

가짜 토큰을 넣고 사이트를 빌드하자 로컬에서도 실패가 재현됐습니다(2번 중 2번). 토큰이 있으면 페이지의 서버 데이터가 조금 늘어납니다. 그만큼 뒤에 있던 버튼의 자식이 지연 참조로 넘어가게 된 것입니다.

## 고친 방법

자식을 복제하기 전에 지연 참조를 풉니다.

```ts
export function resolveLazy(node: ReactNode): ReactNode {
  const lazy = node as unknown as LazyNode | null | undefined;
  return lazy?.$$typeof === Symbol.for('react.lazy')
    ? resolveLazy(lazy._init(lazy._payload))
    : node;
}
```

`_init` 과 `_payload` 는 React 내부 모양이라 반가운 코드는 아닙니다. `use()` 가 있지만 React 18 에는 없는데, 이 라이브러리는 18 도 지원해서 React 가 내부에서 쓰는 방식을 그대로 불렀습니다. 아직 도착하지 않은 값이면 `_init` 이 thenable 을 던지고, Suspense 가 기다립니다.

테스트는 lazy 모양의 객체를 자식으로 직접 넣어, 고치기 전에 실패하는 것을 확인한 뒤 통과시켰습니다.

```tsx
const lazyChild = {
  $$typeof: Symbol.for('react.lazy'),
  _payload: <a href="/signup">시작하기</a>,
  _init: (payload) => payload,
};
render(<Button asChild>{lazyChild}</Button>);
```

## 남긴 교훈

- `asChild` 처럼 자식 요소를 읽거나 복제하는 컴포넌트는, 서버 컴포넌트에서 받은 자식이 **요소가 아닐 수 있다**고 가정해야 합니다.
- 서버 렌더링 문제는 "코드"뿐 아니라 "데이터 크기"로도 갈립니다. 이번에는 CI 와 로컬이 토큰 없이 빌드해 잡지 못했습니다.
- 배포 빌드에만 있는 환경 값은 CI 와 배포의 차이가 됩니다. 값이 비밀이 아니어도 형식만 맞춘 가짜 값으로 한 번 빌드해 볼 수 있습니다.
