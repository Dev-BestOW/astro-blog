---
pubDate: 2026-12-20
title: '고정 헤더가 포커스를 가릴 때 — scroll-padding-top'
description: 'sticky 머리글 아래로 소제목 이동과 Tab 이동 위치를 맞췄습니다. scroll-margin 을 함께 두면 여백이 두 번 더해집니다.'
tags: ['accessibility', 'css']
topic: accessibility
series: '블로그 만들고 운영하기'
---

이 블로그의 머리글은 2026-12-10 부터 화면 위에 늘 붙어 있습니다(`position: sticky`). 휴대폰에서는 위아래 여백을 줄여 53px, 640px 이상 화면에서는 69px 입니다.

머리글을 붙이면 생기는 문제가 있습니다. 목차를 눌러 소제목으로 가거나 Tab 으로 다음 링크로 갈 때, 브라우저는 그 요소를 **화면 맨 위**에 맞춥니다. 그 자리에는 이제 머리글이 있습니다. 이 글은 그 문제를 `scroll-padding-top` 한 줄로 푼 기록과, 고치기 전후를 브라우저로 잰 결과입니다.

## WCAG 2.4.11 이 말하는 것

WCAG 2.2 에 새로 들어온 [2.4.11 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html)(AA)은 이렇게 요구합니다.

> When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content.

키보드 포커스를 받은 요소가 사이트가 만든 콘텐츠에 **완전히** 가려지면 안 된다는 뜻입니다. 이해 문서는 가리는 콘텐츠의 흔한 예로 "sticky footers, sticky headers, and non-modal dialogs" 를 들고, 통과하는 방법으로 "using scroll padding so the banner does not overlap other content" 를 적어 둡니다. 충분한 기법 목록에도 C43 "Using CSS scroll-padding to un-obscure content" 가 있습니다.

일부만 가려지는 것까지 막는 것은 AAA 인 2.4.12 Focus Not Obscured (Enhanced) 입니다.

## 고친 코드

머리글에는 `sticky top-0` 과 배경색을 주었습니다(Tailwind). 배경이 없으면 머리글 뒤로 본문 글자가 비쳐 보입니다.

```html
<header
  class="site-header sticky top-0 z-30 border-b border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
>
  <div class="mx-auto flex max-w-2xl items-center justify-between px-4 py-2 sm:py-4">
```

그리고 `html` 에 `scroll-padding-top` 을 머리글보다 조금 크게 두었습니다.

```css
html {
  scroll-padding-top: 4.5rem;
}
@media (min-width: 640px) {
  html {
    scroll-padding-top: 5rem;
  }
}
```

[MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/scroll-padding-top) 은 `scroll-padding-top` 을 스크롤 영역에서 "the region used as the target region for placing things in view of the user" 의 위쪽 간격이라고 설명합니다. 문서 전체가 스크롤되는 쪽에서는 스크롤 영역이 `html` 이니 여기에 둡니다. 4.5rem(72px)은 휴대폰 머리글 53px 보다, 5rem(80px)은 데스크톱 69px 보다 큽니다. 남는 만큼 머리글과 소제목 사이에 숨 쉴 틈이 생깁니다.

## scroll-margin 과 같이 두면 더해진다

고치기 전에는 소제목(`h2`·`h3`)마다 Tailwind 의 `scroll-mt-20`(`scroll-margin-top: 5rem`)이 있었습니다.

`scroll-margin-top` 은 대상 요소 쪽 여백이고, `scroll-padding-top` 은 스크롤 영역 쪽 여백입니다. 둘은 서로 다른 쪽에 붙기 때문에 **같이 두면 더해집니다.** 그래서 소제목의 `scroll-mt-20` 을 지우고 `html` 한 곳에만 두었습니다. 아래 측정에서 실제로 더해지는 것을 확인했습니다.

## 고치기 전후를 재 보기

빌드한 사이트를 띄우고 Playwright 로 시스템 Chrome 을 움직여, 글 하나(`/posts/forced-colors-mode/`)에서 세 가지 경우를 견줬습니다. 움직임 줄이기(`prefers-reduced-motion: reduce`)를 켜서 부드러운 스크롤 없이 바로 이동하게 했습니다.

- **지금**: `html` 에 `scroll-padding-top` 만
- **여백 없음**: `scroll-padding-top: 0` 으로 덮어씀(머리글만 고정한 상태)
- **둘 다**: 지금 + 소제목에 `scroll-margin-top: 5rem`

잰 것은 두 가지입니다.

1. 주소의 `#` 을 바꿔 소제목 4개로 차례로 이동한 뒤, 소제목의 화면 위 위치
2. 글 끝 링크에서 Shift+Tab 을 40번 누르며, 포커스 받은 요소가 머리글에 완전히 또는 일부 가려진 횟수(머리글 안의 링크와 "본문으로 건너뛰기" 링크는 뺌)

| 화면 폭             | 경우      | 소제목 위치 | 포커스 가림               |
| ------------------- | --------- | ----------- | ------------------------- |
| 390px(머리글 53px)  | 지금      | 72px        | 0 / 30                    |
| 390px               | 여백 없음 | 0px         | 3 / 30 (완전히 2, 일부 1) |
| 390px               | 둘 다     | 152px       | 0 / 30                    |
| 1440px(머리글 69px) | 지금      | 80px        | 0 / 29                    |
| 1440px              | 여백 없음 | 0px         | 5 / 29 (완전히 3, 일부 2) |
| 1440px              | 둘 다     | 160px       | 0 / 29                    |

여백이 없으면 소제목이 화면 맨 위(0px), 곧 머리글 **밑**으로 들어갑니다. 목차를 눌렀는데 제목이 안 보이는 상태입니다. Tab 으로 이동할 때도 링크가 머리글에 완전히 가려진 경우가 있었습니다. 2.4.11 을 어기는 상태입니다.

둘 다 두면 소제목이 152px·160px 에 섭니다. 72 + 80, 80 + 80 으로, 두 값이 정확히 더해진 위치입니다. 가리지는 않지만 화면 위가 쓸데없이 많이 빕니다.

## 확인할 때 주의할 것

- **"가림" 을 셀 때 머리글 자신은 뺍니다.** 처음 잰 값에는 휴대폰에서 1번이 잡혔는데, 열어 보니 "본문으로 건너뛰기" 링크였습니다. 이 링크는 포커스를 받으면 `fixed` 로 화면 위에 나타나 머리글 위에 겹치는 것이 정상입니다.
- **측정은 Chrome 에서만 했습니다.** 다른 브라우저에서 포커스 이동이 `scroll-padding` 을 따르는지는 이 글에서 확인하지 않았습니다.
- 머리글 높이를 바꾸면 `scroll-padding-top` 도 같이 바꿔야 합니다. 그래서 CSS 주석에 머리글 높이(53px·69px)와 이유를 적어 두었습니다.
