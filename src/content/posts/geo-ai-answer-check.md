---
pubDate: 2026-12-09
title: 'AI 답변에 내 라이브러리가 나올까 — GEO 첫 측정'
description: 'AI 서비스 3곳에 같은 질문 5개를 넣었습니다. 인용은 Perplexity 3번뿐, 출처는 문서 쪽이 아닌 첫 화면·llms.txt 였습니다.'
tags: ['geo', 'seo', 'ai']
topic: search-blog
series: 'BestOW UI 만들기'
draft: false
---

검색엔진만큼 AI 답변도 라이브러리를 찾는 통로가 됐습니다. "React 에서 전화번호 하이픈 자동 입력 컴포넌트 추천해 줘" 라고 물었을 때 AI 가 무엇을 추천하는지가, 검색 1페이지만큼 중요해졌습니다. 이렇게 AI 답변에 나오도록 다듬는 일을 흔히 GEO(Generative Engine Optimization)라고 부릅니다.

[BestOW UI](https://bestow-ui.com/) 는 문서 쪽을 정적 HTML 로 만들고 `llms.txt` 를 두는 등 준비를 해 왔습니다([Storybook 문서가 검색에 안 잡힐 때](/posts/design-system-docs-seo-geo/)). 12월 1일에 처음으로 "실제로 나오는지" 를 재 봤습니다. 이 글은 그 방법과 결과입니다. 한 번 잰 결과라서, 결론보다는 **다음 달과 비교할 기준선**에 가깝습니다.

## 재는 방법

한 달에 한 번, 같은 질문 5개를 같은 서비스 3곳(ChatGPT·Perplexity·Gemini)에 넣기로 했습니다.

| #   | 질문                                                    |
| --- | ------------------------------------------------------- |
| Q1  | React 에서 전화번호 하이픈 자동 입력 컴포넌트 추천해 줘 |
| Q2  | 사업자등록번호 검증 React                               |
| Q3  | 한국 서비스용 React 디자인 시스템                       |
| Q4  | KWCAG 접근성 지킨 React 컴포넌트 라이브러리             |
| Q5  | 약관 전체 동의 체크박스 React 접근성                    |

질문은 라이브러리가 실제로 푸는 문제로 골랐습니다. 이름(BestOW UI)을 넣은 질문은 뺐습니다. 이름을 아는 사람은 이미 찾아온 사람이기 때문입니다.

답마다 세 가지로 적습니다.

- **인용**: 답의 출처 링크에 우리 사이트·GitHub·npm 이 있다
- **언급**: 이름은 나오지만 링크는 없다
- **없음**

방법은 로그인하지 않은 새 창에서 묻는 것으로 정했고, 답은 각 서비스의 공유 링크로 남겼습니다.

## 결과

|            | Q1   | Q2   | Q3       | Q4       | Q5          |
| ---------- | ---- | ---- | -------- | -------- | ----------- |
| ChatGPT    | 없음 | 없음 | 없음     | 없음     | (묻지 않음) |
| Gemini     | 없음 | 없음 | 없음     | 없음     | 없음        |
| Perplexity | 없음 | 없음 | **인용** | **인용** | **인용**    |

14번 물어서 인용 3번, 모두 Perplexity 였습니다.

## 서비스마다 무엇을 추천했나

**ChatGPT** 는 Q1 에 react-imask 를 1순위로, react-phone-number-input·react-phone-input-2 를 함께 추천했습니다. Q2·Q3 에는 특정 라이브러리 없이 "직접 만들라" 며 코드를 보여 줬습니다. Q4 는 React Aria Components 를 1순위로 Radix·Ariakit·MUI·Headless UI 를 들었습니다. 출처는 모두 영어 공식 문서와 W3C 문서였습니다.

**Gemini** 는 Q1 에서 react-number-format·@react-input/mask·libphonenumber-js 를 소개하면서도 직접 만드는 쪽을 추천했습니다. Q3 에서는 KRDS(정부 디자인 시스템)·SEED Design(당근)·TDS(토스) 같은 한국 디자인 시스템을 이름까지 들어 비교했습니다. Q4 의 1순위는 **HANUI**(KRDS 기반, KWCAG 2.2 AA 를 내건 React 라이브러리)였습니다. 우리와 가장 가까운 자리를 다른 라이브러리가 차지하고 있었습니다.

**Perplexity** 는 Q3 에서 "일반 민간 서비스라면 BestOW UI가 가장 실용적입니다" 라고 하고, 공공 서비스라면 HANUI 라고 나눴습니다. Q4 에서는 "BestOW UI는 모든 컴포넌트가 배포 전 접근성 검사를 통과하도록 하고, KWCAG 2.2 항목별 대응 근거를 공개합니다. 고대비, 320px 리플로, 기본 글꼴 2배, VoiceOver·NVDA 검증도 포함합니다." 라고 설명했는데, 모두 실제로 하는 일과 맞았습니다. Q5 에서는 직접 짜는 코드를 먼저 보여 준 뒤 AgreementGroup 컴포넌트를 쓰는 예를 덧붙였습니다.

## 어디를 인용했나

Perplexity 의 출처 21개 가운데 우리 것은 넷이었습니다.

- 소개 사이트 첫 화면
- GitHub 저장소
- **Context7 의 `llms.txt`** — AI 코딩 도구용으로 만든 문서
- **GeekNews** 에 올라온 소개 글

정작 공들여 만든 **문서 쪽**(`/components/…`, `/korean-utils/…`, `/compare/`)은 하나도 인용되지 않았습니다. 문서 쪽은 만든 지 2주 남짓이고, 구글 색인도 그즈음 막 늘어난 참이라([서치 콘솔 첫 3주](/posts/search-console-first-weeks/)) 아직 이르다고 봅니다.

## 틀린 설명 하나

Perplexity 가 보여 준 AgreementGroup 예시는 항목을 이렇게 썼습니다.

```tsx
items={[
  { id: "terms", label: "이용약관 동의", required: true },
  // …
]}
```

실제 API 는 항목 키가 `id` 가 아니라 `value` 입니다. README 와 AI 도구용 규칙 파일에는 모두 `value` 로 적혀 있어서, 문서가 틀린 것은 아니었습니다. 같은 답의 바로 위에 직접 짠 코드가 `id` 를 쓰고 있었는데, 그게 섞인 것으로 보입니다(추정). `value`·`onValueChange` 로 값을 다룬다는 설명은 맞았습니다.

AI 답변을 잴 때 "나오는지" 만큼 "맞게 나오는지" 도 적어 두는 이유입니다. 틀린 설명이 문서 탓이면 문서를 고칠 단서가 됩니다.

## 잡음 하나

Perplexity 출처에 `bestow.com` 이 섞여 있었습니다. 이름이 같은 미국 회사(Bestow Inc)입니다. npm 스코프를 `@bestow` 대신 `@bestow-ui` 로 쓰는 것도 같은 이유입니다(`@bestow` 는 그 회사 것). 이름이 겹치는 이상 계속 생길 잡음이라, 기록만 해 둡니다.

## 측정 방법에서 잘못한 것

처음이라 조건을 다 지키지 못했습니다. 다음 달 비교를 위해 그대로 적습니다.

- **질문마다 새 대화로 묻지 않았습니다.** 세 서비스 모두 한 대화창에서 이어 물었습니다. 앞 답이 뒤 답에 영향을 줬을 수 있습니다.
- **Perplexity 는 Q3~Q5 를 한 번에 물었습니다.** 그래서 "세 질문을 한 흐름으로 보면" 하고 묶어 답했습니다.
- **ChatGPT 에는 Q5 를 묻지 않았습니다.**

다음 달부터는 질문마다 새 대화로 묻고, 결과는 공유 링크로 받기로 했습니다. Perplexity 는 공유 범위를 "링크가 있는 사람" 으로 바꿔야 남이 열 수 있고, 출처 목록은 답 위쪽의 "링크" 탭에 따로 있습니다.

## 방문 통계로 본 AI 유입

같은 기간 Cloudflare Web Analytics 에서 AI 서비스(chatgpt·perplexity·gemini·copilot 등)를 referrer 로 단 방문은 0건이었습니다. AI 앱은 referrer 를 보내지 않는 경우가 많아 실제보다 적게 잡히므로, 이 숫자는 늘어나는 흐름만 볼 생각입니다.

## 정리

- 같은 질문 14번 중 인용 3번, 모두 Perplexity 였습니다. ChatGPT·Gemini 에는 이름도 나오지 않았습니다.
- 인용된 출처는 문서 쪽이 아니라 **첫 화면·GitHub·llms.txt·커뮤니티 글**이었습니다. AI 도구용으로 따로 만든 `llms.txt` 가 실제로 쓰인 것을 확인했습니다.
- Gemini 는 한국 디자인 시스템을 직접 비교했고, 접근성 질문에서는 HANUI 를 1순위로 올렸습니다. [다른 라이브러리와 비교한 쪽](https://bestow-ui.com/compare/)이 인용될지가 다음 달에 볼 지점입니다.
- 틀린 설명은 하나(항목 키 `id`), 문서 탓은 아니었습니다.
- 한 번 잰 결과이고 조건도 다 지키지 못했습니다. 다음 달 같은 방법으로 다시 재서 비교하겠습니다.
