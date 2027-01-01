---
pubDate: 2027-01-01
title: 'Next.js 기본 템플릿에서 UI 라이브러리가 깨질 때'
description: 'create-next-app과 Vite의 전역 CSS가 컴포넌트를 덮는 세 가지 경우와 해결 방법입니다.'
tags: ['css', 'nextjs', 'vite', 'tailwind']
topic: react-design-system
series: 'BestOW UI 만들기'
---

라이브러리를 만드는 쪽은 늘 자기 예제 앱에서 확인합니다. 그 앱은 이미 문제가 없도록 다듬어져 있습니다. 2026-12-04 에 빈 `create-next-app`(기본값)과 `create-vite` react-ts 프로젝트를 만들고, npm 에 배포한 [BestOW UI](https://bestow-ui.com/) 를 **README 만 보고** 설치해 봤습니다.

첫 화면까지 빌드 오류도 콘솔 오류도 없었습니다. 그런데 화면은 이상했습니다. 막힌 곳은 모두 **템플릿의 전역 CSS** 였습니다.

## 1. Tailwind 클래스가 컴포넌트에 안 먹는다

라이브러리 CSS 는 `@layer bestow` 안에 있습니다. 템플릿의 `globals.css` 를 라이브러리 `styles.css` 보다 먼저 불러오면 레이어가 선언된 순서가 꼬여, `bestow` 가 가장 마지막 레이어가 됩니다. 마지막 레이어가 이기므로 컴포넌트에 준 Tailwind 유틸리티 클래스가 적용되지 않습니다.

전역 CSS 맨 위에 순서를 적어 두면 해결됩니다.

```css
@layer theme, base, bestow, components, utilities;
```

## 2. OS 다크 모드에서 검은 페이지에 흰 카드

템플릿의 `body` 에는 `prefers-color-scheme: dark` 일 때 배경을 어둡게 하는 규칙이 있습니다. README 예시는 `theme="light"` 였습니다. 그래서 다크 모드인 컴퓨터에서는 페이지는 검고 라이브러리 영역만 흰색이 됐습니다.

템플릿의 전역 색 규칙을 지우고, 테마 배경이 화면 끝까지 채워지게 합니다.

```tsx
<body style={{ margin: 0 }}>
  <ThemeProvider style={{ minHeight: '100vh' }}>…</ThemeProvider>
</body>
```

Storybook 과 예제 앱에는 이 두 줄이 이미 있었고, **README 예시에만 없었습니다.**

## 3. Vite 의 h1·#root 스타일이 컴포넌트를 덮는다

Vite 템플릿의 `index.css` 에는 `h1` 크기와 `#root` 가운데 정렬이 있습니다. 이 규칙이 `Typography`, 입력 라벨, 토스트의 모양을 바꿨습니다. 레이어 밖에 있는 CSS 는 레이어 안의 CSS 를 항상 이기기 때문입니다. 지우는 것이 답입니다.

이 성질 자체는 의도한 것입니다. 사용자가 쓴 CSS 가 라이브러리를 언제든 덮을 수 있어야 합니다. 다만 템플릿이 넣어 둔 CSS 도 "사용자 CSS" 가 된다는 점을 안내에서 빠뜨렸습니다.

## 고친 것은 코드가 아니라 문서

README 두 곳과 시작하기 문서에 "기본 템플릿이라면" 안내를 넣고, npm README 가 갱신되도록 patch 버전을 냈습니다.

라이브러리를 만들고 있다면 한 번쯤 **빈 템플릿에서, 내 README 에 적힌 것만** 해 보기를 권합니다. 내 머릿속에만 있는 준비 과정이 드러납니다.
