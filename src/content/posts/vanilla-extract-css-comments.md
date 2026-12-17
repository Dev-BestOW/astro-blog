---
pubDate: 2026-12-17
title: 'CSS 번들 3/4 가 주석이었다 — vanilla-extract'
description: 'brotli 33 kB 로 잡힌 디자인 시스템 CSS 의 원인은 파일마다 붙은 디버그 이름 주석이었습니다. 4분의 1 로 줄인 방법입니다.'
tags: ['css', 'performance', 'design-system']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 는 스타일을 vanilla-extract 로 씁니다. `.css.ts` 파일에 TypeScript 로 스타일을 쓰면 빌드 때 진짜 CSS 파일이 나오는 방식입니다. 실행 중에 스타일을 만드는 비용이 없어 서버 컴포넌트에서도 씁니다.

2026년 10월, 컴포넌트를 쓰는 만큼만 CSS 를 받게 나눌지(컴포넌트별 CSS import) 검토하다가 CSS 파일 크기를 쟀습니다. **brotli 로 33.1 kB** 였습니다. 나흘 전에는 이 파일이 크기 한도(28 kB)를 넘어 한도를 36 kB 로 올리기까지 했습니다. 나누는 작업은 꽤 큰 일이라, 하기 전에 무엇이 큰지부터 봤습니다.

## 파일 안을 보니

`dist/index.css` 를 열어 보니 파일 사이사이에 이런 줄이 있었습니다(앞부분만).

```css
/* vanilla-extract-css-ns:src/theme/contract.css.ts.vanilla.css?source=#H4sIAAAAAAAAE-2aXW_bNhSG7_sriOSmAaRA1Jct9WYrhg7Y0GJogN1TEukIlURDkhunQ__7oA9LtnN4RKEbkGEs0gQxXx2RLz_C55BxLWVL_npDiG0nvGnlk93sWcpt… */
```

이 한 줄이 아주 깁니다. 원본 `.css.ts` 파일마다 하나씩 있었습니다.

### 이 주석은 어디서 오나

두 도구가 함께 만든 것이었습니다.

1. **vanilla-extract** 의 esbuild 플러그인은 `.css.ts` 를 실행해 CSS 를 만든 뒤, 그 CSS 를 **가상 파일**로 esbuild 에 넘깁니다. 가상 파일 이름은 `vanilla-extract-css-ns:<경로>.vanilla.css?source=<CSS 원문>` 꼴입니다. 이름 안에 **CSS 원문 전체**가 인코딩되어 들어갑니다.
2. **esbuild** 는 CSS 를 하나로 묶을 때, 압축(minify)하지 않으면 원래 어느 파일이었는지 알려 주려고 **파일마다 그 이름을 주석으로** 남깁니다.

그래서 각 파일의 CSS 앞에, 그 CSS 를 인코딩한 긴 주석이 붙었습니다. 사실상 **CSS 를 두 번** 싣고 있었던 셈입니다.

### 압축해도 줄지 않는 이유

같은 내용을 두 번 실으면 gzip·brotli 가 반복을 찾아 줄여 줄 것 같습니다. 그런데 주석의 인코딩을 보면 그렇지 않습니다. `H4sI` 로 시작하는데, 이것을 base64 로 풀면 `1f 8b 08` 입니다. **gzip 파일의 시작 바이트**입니다. 즉 CSS 를 gzip 으로 압축한 뒤 base64 로 바꾼 값입니다.

이미 압축된 데이터는 거의 무작위 바이트처럼 보여서 다시 압축해도 줄지 않습니다. 원문 CSS 와 닮은 데도 없어서 반복으로 잡히지도 않습니다. 그래서 전송 크기(brotli)에서 이 주석이 차지하는 몫이 원래 크기보다 훨씬 컸습니다.

당시 측정으로 33.1 kB 중 약 **24 kB 가 이 주석**이었고, 실제 CSS 는 **9.2 kB** 였습니다. 나흘 전에 올린 한도도 결국 이 주석 때문이었습니다.

## 고친 방법: 빌드 뒤에 이름을 경로로 줄인다

방법은 몇 가지가 있었습니다.

- **CSS 를 minify 한다**: 주석이 사라지지만 사용자가 받는 CSS 의 모양이 통째로 바뀝니다. 이번에는 크기 문제만 풀고 싶었습니다.
- **주석을 모두 지운다**: 소스맵의 줄 번호가 어긋납니다.
- **주석 내용만 경로로 바꾼다**: 어느 파일인지 알려 주는 원래 목적은 지키고, 원문만 뺍니다.

세 번째를 골랐습니다. tsup(esbuild 기반 빌드 도구)의 `onSuccess` 에서 결과 파일을 고칩니다(실제 코드, 줄임).

```ts
/**
 * vanilla-extract 는 CSS 파일마다 `vanilla-extract-css-ns:<경로>.vanilla.css?source=<원본 CSS base64>` 라는 이름을 붙이고,
 * esbuild 는 압축하지 않은 CSS 에 파일마다 그 이름을 주석으로 남긴다 — styles.css(brotli 33 kB)의 24 kB 가 이 주석이었다.
 * 주석과 소스맵 sources 를 경로(`src/components/Badge/Badge.css.ts`)만 남기게 줄인다. 주석은 줄을 지우지 않고 내용만 바꿔
 * 소스맵의 줄 번호가 그대로 맞는다. 형식이 바뀌어 하나라도 남으면 빌드를 실패시킨다 (size-limit "styles.css" 도 감시).
 */
async function shortenCssSourceNames() {
  const { readFile, writeFile } = await import('node:fs/promises');
  const shorten = (name: string) => name.replace(/^vanilla-extract-css-ns:(.+?)\.vanilla\.css\?source=.*$/, '$1');
  const css = (await readFile('dist/index.css', 'utf8')).replace(
    /^\/\* (vanilla-extract-css-ns:\S+) \*\/$/gm,
    (_, name: string) => `/* ${shorten(name)} */`,
  );
  const map = JSON.parse(await readFile('dist/index.css.map', 'utf8')) as { sources: string[]; mappings: string };
  map.sources = map.sources.map(shorten);
  if (css.includes('vanilla-extract-css-ns:') || map.sources.some((source) => source.includes('?source='))) {
    throw new Error('dist/index.css 에 vanilla-extract 디버그 이름이 남았습니다 (tsup.config.ts shortenCssSourceNames)');
  }
  await writeFile('dist/index.css', css);
  await writeFile('dist/index.css.map', JSON.stringify(map));
}
```

신경 쓴 점이 세 가지입니다.

- **소스맵**의 `sources` 에도 같은 이름이 들어 있어 함께 줄입니다. 그대로 두면 `.map` 파일에 원문이 남습니다.
- 주석 **줄은 지우지 않고 내용만** 바꿉니다. 줄 수가 같으니 소스맵의 줄 번호가 그대로 맞습니다.
- 정규식은 도구의 출력 형식에 기대고 있습니다. vanilla-extract 나 esbuild 가 형식을 바꾸면 정규식이 아무것도 못 찾고 **조용히 지나갈** 수 있습니다. 그래서 하나라도 남으면 **빌드를 실패**시킵니다. 번들 크기 검사(size-limit)에도 CSS 파일 항목을 두어 크기가 갑자기 늘면 잡게 했습니다.

## 지금 다시 재 보면

이 글을 쓰면서 지금 코드(그사이 컴포넌트가 늘었고 `@layer` 감싸기도 더해짐)로 후처리를 뺀 빌드와 비교해 봤습니다.

|                         | 원본 크기 | gzip    | brotli  |
| ----------------------- | --------- | ------- | ------- |
| 후처리 없음 (주석 60개) | 178.0 kB  | 48.7 kB | 42.3 kB |
| 후처리 있음             | 121.8 kB  | 14.4 kB | 11.9 kB |

원본 크기는 1.5배 차이지만, **brotli 로는 3.6배** 차이입니다. 앞에서 말한 "압축된 데이터는 다시 압축되지 않는다" 가 그대로 보입니다.

## 정리

- CSS 번들이 커 보이면 나누거나 줄이는 작업 전에 **파일을 열어** 무엇이 큰지 봅니다. 이번에는 CSS 가 아니라 주석이었습니다.
- vanilla-extract + esbuild 조합은 압축하지 않은 CSS 에 파일마다 **CSS 원문을 gzip+base64 로 담은 이름**을 주석으로 남깁니다. 이미 압축된 값이라 전송 크기에서 특히 큽니다.
- 결과 파일을 고치는 후처리는 도구의 출력 형식에 기댑니다. 형식이 바뀌어 아무 일도 안 하게 되면 **빌드가 실패하도록** 확인을 넣습니다.
- 덕분에 "컴포넌트별 CSS 나누기" 는 급하지 않은 일이 됐습니다. 전체가 brotli 9.2 kB 라면 나누는 이득이 작습니다. 크기 한도는 36 kB 에서 12 kB 로 다시 낮췄습니다.
