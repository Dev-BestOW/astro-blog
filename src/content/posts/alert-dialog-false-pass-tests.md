---
pubDate: 2026-12-14
title: 'React 확인 대화상자 — 거짓으로 통과한 테스트 둘'
description: 'Radix Dialog 위에 AlertDialog 를 만들며 정한 처음 포커스·바깥 클릭과, 구현을 지워도 통과하던 테스트 이야기입니다.'
tags: ['react', 'accessibility', 'testing']
topic: accessibility
series: 'BestOW UI 만들기'
draft: false
---

"주문을 취소할까요?" 처럼 되돌릴 수 없는 일 앞에서 한 번 더 묻는 대화상자가 있습니다. WAI-ARIA 에서는 `role="alertdialog"` 로 구분합니다. React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 에는 일반 대화상자(Modal)만 있어서, 확인 대화상자를 직접 Modal 로 조립해야 했습니다. 비교해 본 다른 디자인 시스템 6곳 중 5곳에 따로 있는 컴포넌트라 AlertDialog 를 추가했습니다.

만들면서 정한 것들과, **처음 쓴 테스트 둘이 구현을 망가뜨려도 통과했던** 일을 정리합니다.

## Radix AlertDialog 대신 Dialog 위에

Radix 에는 `@radix-ui/react-alert-dialog` 가 따로 있습니다. 처음에는 그것을 쓰려 했는데, 두 가지가 걸렸습니다.

- **크기**: 이미 쓰고 있는 Modal 에 더했을 때 늘어나는 양을 재 보니, Radix AlertDialog 는 +465 B, 이미 쓰는 `@radix-ui/react-dialog` 위에 직접 만들면 +157 B 였습니다.
- **두 벌 위험**: alert-dialog 1.2.4 는 react-dialog 를 `1.3.4` 처럼 **정확한 버전으로 고정**해 의존합니다. 우리는 `^1.3.1` 범위로 씁니다. 버전이 어긋나면 사용자 앱에 react-dialog 가 두 벌 설치될 수 있습니다.

그래서 react-dialog 위에 직접 만들었습니다. 필요한 동작은 많지 않았습니다.

## 정한 동작

### 처음 포커스는 "취소"

대화상자가 열리면 기본으로 첫 번째 포커스 가능한 요소에 포커스가 갑니다. 확인 대화상자에서 그게 "확인" 이면, 사용자가 무심코 Enter 를 눌렀을 때 주문이 취소됩니다. 되돌릴 수 없는 일이니 **처음 포커스는 취소 버튼**에 둡니다(실제 코드).

```tsx
onOpenAutoFocus={(event) => {
  focus.onOpenAutoFocus();
  // 실수로 Enter 를 눌러도 확인되지 않게 처음 포커스는 취소에 둔다
  event.preventDefault();
  cancelRef.current?.focus();
}}
```

### 바깥을 눌러도 닫히지 않는다

일반 대화상자는 바깥(어두운 배경)을 누르면 닫힙니다. 확인 대화상자는 **답을 해야** 닫혀야 합니다. 바깥 클릭으로 닫히면 사용자는 "취소된 건지" 헷갈립니다. Radix 의 `onInteractOutside` 는 바깥 클릭과 바깥으로 포커스가 나가는 경우를 둘 다 받습니다.

```tsx
// 바깥 클릭·바깥 포커스로 닫히지 않게 한다 (onInteractOutside 가 둘 다 받는다)
onInteractOutside={(event) => event.preventDefault()}
```

Esc 는 그대로 둡니다. 키보드 사용자에게 Esc 는 "취소" 와 같은 뜻이기 때문입니다. X 닫기 버튼도 두지 않았습니다. 닫는 길은 "취소"·"확인"·Esc 뿐입니다.

### onConfirm 이 Promise 면 기다린다

확인을 누르면 서버에 요청을 보내는 경우가 많습니다. `onConfirm` 이 Promise 를 돌려주면 끝날 때까지 확인 버튼은 로딩, 취소는 비활성으로 두고 **닫히지 않게** 합니다. 실패(거절)하면 열린 채로 버튼만 돌아와 다시 시도할 수 있습니다.

여기서 코드 리뷰가 문제 하나를 찾았습니다. 요청을 기다리는 동안 **부모가 대화상자를 닫았다가 다시 열면**(화면 이동 등) 어떻게 될까요. 첫 요청의 결과가 늦게 도착해서 새로 연 대화상자를 닫아 버립니다. 먼저 이 상황을 테스트로 재현해 실패하는 것을 본 뒤, 요청마다 번호를 매겨 고쳤습니다(실제 코드, 줄임).

```tsx
// 확인 요청 번호. 닫히거나(부모가 open=false 로 닫는 경우 포함) 사라지면 번호를 올려, 늦게 온 결과가
// 다음에 연 대화상자를 닫거나 로딩을 풀지 못하게 한다
const request = useRef(0);
useEffect(() => {
  if (!isOpen) request.current += 1;
}, [isOpen]);

const confirm = () => {
  if (pending) return;
  const result: unknown = onConfirm?.();
  if (!isThenable(result)) {
    close();
    return;
  }
  const id = ++request.current;
  setPending(true);
  result.then(
    () => {
      if (request.current !== id) return;
      setPending(false);
      close();
    },
    // 거절은 여기서 받는다(처리되지 않은 rejection 을 남기지 않음). 오류 안내는 앱이 children 으로 보여 준다
    () => {
      if (request.current === id) setPending(false);
    },
  );
};
```

## 거짓으로 통과한 테스트 둘

이 프로젝트에서는 테스트를 쓴 뒤 **구현을 일부러 망가뜨려 보고** 테스트가 실패하는지 확인합니다. 테스트가 그 상황을 실제로 만들지 못하면, 구현이 틀려도 통과하기 때문입니다. AlertDialog 에서는 구현을 6가지로 망가뜨려 봤는데, 그중 2가지를 처음 쓴 테스트가 잡지 못했습니다. 테스트를 고친 뒤에는 6가지 모두 잡혔습니다.

### 1. 처음 포커스 테스트

처음 테스트는 대화상자 본문에 링크를 넣고, 그래도 포커스가 취소 버튼에 가는지 봤습니다. 본문의 링크가 "첫 번째 포커스 가능한 요소" 이니, 위의 `onOpenAutoFocus` 를 지우면 포커스가 링크로 가서 실패할 것이라고 생각했습니다.

그런데 지워도 통과했습니다. Radix 는 대화상자가 열릴 때 처음 포커스할 곳을 고르면서 **링크를 건너뜁니다.** 그래서 링크를 넣으면 구현이 있든 없든 포커스가 다음 요소, 즉 취소 버튼으로 갔습니다. 테스트가 확인하고 싶었던 "우리 코드가 포커스를 옮긴다" 는 상황을 만들지 못한 것입니다.

본문에 링크 대신 **버튼**을 넣으니, 구현을 지웠을 때 포커스가 그 버튼으로 가서 실패했습니다(실제 코드).

```tsx
it('본문에 포커스 가능한 요소가 있어도 처음 포커스는 취소 버튼이다', async () => {
  // Radix 는 처음 포커스에서 링크를 건너뛰므로 버튼으로 확인한다(링크로는 기본 동작과 구별되지 않는다)
  openDialog({ children: <button type="button">환불 규정 보기</button> });
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: '취소' })));
});
```

### 2. 바깥 클릭 테스트

처음 테스트는 열린 뒤 바로 배경에 `click` 이벤트를 보내고, 대화상자가 그대로 있는지 봤습니다. 이것도 `onInteractOutside` 를 지워도 통과했습니다.

Radix 의 바깥 클릭 감지는 두 가지 조건이 있었습니다.

- 대화상자가 열린 **다음 틱**에 감지를 붙입니다. 열자마자 보낸 이벤트는 아무도 듣지 않습니다.
- `click` 만으로는 바깥 클릭으로 보지 않습니다. **`pointerdown` 이 먼저** 와야 합니다.

그래서 처음 테스트의 click 은 구현과 상관없이 무시되고 있었습니다. 한 틱 기다리고 `pointerDown` 뒤에 `click` 을 보내게 고치니, 구현을 지웠을 때 대화상자가 닫혀 실패했습니다(실제 코드).

```tsx
it('바깥(오버레이)을 눌러도 닫히지 않는다', async () => {
  openDialog();
  const overlay = screen.getByRole('alertdialog').previousElementSibling as HTMLElement;
  // Radix 는 열린 다음 틱에 바깥 클릭 감지를 붙이고, pointerdown 뒤 click 이 와야 바깥 클릭으로 본다
  await new Promise((resolve) => setTimeout(resolve, 0));
  fireEvent.pointerDown(overlay);
  fireEvent.click(overlay);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.getByRole('alertdialog')).toBeTruthy();
});
```

두 경우 모두 "막아야 할 일이 일어나지 않았다" 를 확인하는 테스트였습니다. 이런 테스트는 **원래 일어나지 않는 상황**에서도 통과합니다. 그래서 막는 코드를 지웠을 때 정말로 그 일이 일어나는지 꼭 봐야 합니다.

## 실제 화면에 넣어 보기

컴포넌트만 만들고 끝내지 않고, 예제 앱의 주문 관리 화면(행 메뉴의 "주문 취소", 여러 주문 일괄 취소)이 이 대화상자를 거치게 바꿨습니다. 여기서 하나를 더 찾았습니다. 일괄 취소가 끝나면 선택했던 주문 카드가 사라지는데, 대화상자를 연 버튼이 그 안에 있어 **포커스가 돌아갈 곳이 없어져** `body` 로 갔습니다. 키보드 사용자는 화면 맨 처음으로 돌아가게 됩니다. 남아 있는 "이 페이지 모두 선택" 체크박스로 포커스를 돌리게 고치고, E2E 로 확인했습니다.

## 정리

- 확인 대화상자는 `role="alertdialog"`, 처음 포커스는 취소, 바깥 클릭으로 닫히지 않음, Esc 는 취소로 둡니다.
- `onConfirm` 이 Promise 면 기다리되, 기다리는 사이에 닫혔다 열리면 **옛 결과가 새 대화상자에 닿지 않게** 요청 번호로 막습니다.
- "무엇이 일어나지 않는다" 를 확인하는 테스트는 구현을 지워 보고 실패하는지 봅니다. 라이브러리의 기본 동작(링크 건너뛰기, pointerdown 필요)이 테스트를 대신 통과시킬 수 있습니다.
- 버튼이 사라지는 동작 뒤에는 포커스가 어디로 가는지 확인합니다.
