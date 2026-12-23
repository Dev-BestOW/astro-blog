---
pubDate: 2026-12-19
title: '웹폰트 용량 줄이기 — 빌드 뒤 쓰인 글자만 남기기'
description: 'Pretendard 가변 글꼴 630 kB 를 사이트에 나온 글자와 굵기 400~700 만 남겨 137 kB 로 만든 빌드 스크립트입니다.'
tags: ['performance', 'astro', 'css']
topic: web-platform
series: '블로그 만들고 운영하기'
---

이 블로그는 본문 글꼴로 Pretendard 가변 글꼴(Variable)을 직접 올려 씁니다. 처음에는 상용 한글 2,780자를 담은 woff2 파일 하나(630 kB)를 모든 쪽에서 받았습니다. 쪽 하나를 열 때 받는 양의 3분의 2가 이 글꼴이었습니다.

그래서 **빌드가 끝난 뒤, 사이트에 실제로 나온 글자와 쓰는 굵기만 남기도록** 글꼴을 다시 줄이는 스크립트를 붙였습니다. 오늘(2026-12-13) 빌드에서는 630 kB 가 137 kB 가 됩니다.

## 왜 빌드 "뒤" 에 줄이나

한글 웹폰트를 줄이는 흔한 방법은 미리 정한 글자 목록(상용 2,350자·2,780자 등)으로 서브셋을 만드는 것입니다. 이 블로그의 원본 파일도 그렇게 만든 것입니다. 하지만 글이 수십 편인 블로그에서 실제로 쓰는 한글은 그보다 훨씬 적습니다.

정적 사이트는 빌드가 끝나면 모든 쪽이 `dist/` 에 HTML 로 있습니다. 그러니 그 HTML 을 다 읽으면 **사이트에 나오는 글자 전부**를 알 수 있습니다. 글을 새로 쓰면 다음 빌드에서 새 글자가 자동으로 들어갑니다.

`package.json` 의 빌드 명령은 이렇습니다. Astro 빌드와 Pagefind(검색 색인) 사이에 글꼴 줄이기가 들어갑니다.

```json
"build": "astro build && node scripts/subset-dist-font.mjs && pagefind --site dist"
```

## 글자 모으기

`dist/` 의 모든 `.html`·`.xml` 파일(RSS·사이트맵 포함)을 이어 붙이고, 거기에 늘 넣을 글자 범위를 더합니다. 아래는 `scripts/subset-dist-font.mjs` 에서 줄인 코드입니다.

```js
// 글자 출처: 모든 쪽 HTML(인라인 스크립트의 검색 UI 문구 포함)과 RSS·사이트맵
let text = '';
for (const file of files.filter((f) => /\.(html|xml)$/.test(f)))
  text += fs.readFileSync(file, 'utf8');
const always = [
  [0x20, 0x7e], // ASCII
  [0x2010, 0x2027], // 대시·따옴표·…
  [0x20a9, 0x20a9], // ₩
  [0x2190, 0x2199], // 화살표
  [0x3130, 0x3163], // 한글 호환 자모(ㅋㅋ·ㅠㅠ)
];
let extra = '';
for (const [start, end] of always)
  for (let cp = start; cp <= end; cp++) extra += String.fromCodePoint(cp);
const chars = [...new Set(text + extra)].join('');
```

HTML 태그·속성 이름도 같이 들어가지만, 그것들은 ASCII 라 어차피 넣는 글자입니다. 손으로 고를 필요가 없어서 HTML 을 통째로 읽었습니다.

## 굵기도 줄이기

가변 글꼴은 굵기(`wght` 축)를 이어진 범위로 담습니다. Pretendard 가변 글꼴의 범위는 45부터 920까지입니다(pretendard 패키지 CSS 의 `font-weight: 45 920`). 이 블로그에서 쓰는 굵기 클래스는 `font-normal`·`font-medium`·`font-semibold`·`font-bold`, 곧 400부터 700까지뿐입니다.

서브셋은 [subset-font](https://www.npmjs.com/package/subset-font) 패키지로 만듭니다. `variationAxes` 로 `wght` 축 범위를 400~700 으로 좁힐 수 있습니다.

```js
const subset = await subsetFont(source, chars, {
  targetFormat: 'woff2',
  variationAxes: { wght: { min: 400, max: 700 } },
});
```

CSS 의 `@font-face` 도 같은 범위로 맞췄습니다. 이 범위 밖의 굵기를 쓰게 되면 두 곳을 함께 바꿔야 합니다.

```css
@font-face {
  font-family: 'Pretendard Variable';
  font-style: normal;
  font-display: swap;
  font-weight: 400 700;
  src: url('../assets/fonts/PretendardVariable.subset.woff2') format('woff2');
}
```

굵기 범위를 좁힌 효과가 얼마나 되는지 같은 글자로 따로 재 봤습니다(2026-12-13, 글자 1,024개).

| 줄인 것                      | 크기     |
| ---------------------------- | -------- |
| 원본(상용 2,780자·굵기 전체) | 630.5 kB |
| 글자만 줄임                  | 188.5 kB |
| 글자 + 굵기 400~700          | 137.0 kB |

글자를 줄여서 3분의 1 이하가 되고, 굵기를 좁혀서 다시 약 4분의 1이 줄었습니다.

## 파일 이름을 내용으로 다시 짓기

여기서 놓치기 쉬운 문제가 하나 있었습니다. Astro 는 빌드할 때 글꼴 파일 이름에 해시를 붙입니다(`PretendardVariable.subset.BsuguvsS.woff2`). 그런데 이 해시는 **원본 파일**에서 나옵니다. 원본은 그대로이니, 새 글로 글자가 늘어도 이름이 같습니다. 그러면 브라우저는 캐시에 있는 **글자가 모자란 옛 파일**을 계속 씁니다.

그래서 줄인 결과물의 내용으로 해시를 다시 만들고, CSS 의 참조를 새 이름으로 바꿉니다(줄인 코드).

```js
const hash = createHash('sha256').update(subset).digest('base64url').slice(0, 8);
const newName = `PretendardVariable.subset.${hash}.woff2`;

let replaced = 0;
for (const file of files.filter((f) => /\.(css|html)$/.test(f))) {
  const content = fs.readFileSync(file, 'utf8');
  if (!content.includes(fontName)) continue;
  fs.writeFileSync(file, content.replaceAll(fontName, newName));
  replaced++;
}
if (replaced === 0) fail(`${fontName} 를 참조하는 CSS·HTML 을 찾지 못했어요`);
```

글꼴 파일이 하나가 아니거나 참조를 못 찾으면 **빌드를 실패**시킵니다. 조용히 넘어가면 줄지 않은 630 kB 글꼴이 그대로 배포되는데, 화면으로는 알아채기 어렵기 때문입니다.

## 실제로 얼마나 줄었나

빌드 로그에 결과가 한 줄로 남습니다.

```text
[subset-dist-font] PretendardVariable.subset.BsuguvsS.woff2 (630 kB) → PretendardVariable.subset.wAwEiP5k.woff2 (137 kB), 글자 1024개(한글 819), 굵기 400~700, 참조 1곳
```

처음 붙였을 때(2026-11-17)는 글자 853개(한글 661)에 116 kB 였습니다. 그 뒤 글이 늘면서 한 달 사이에 한글이 158자 늘고 파일이 21 kB 커졌습니다. 글이 늘수록 조금씩 커지지만, 상용 2,780자를 모두 담은 원본보다 작게 남습니다.

## 남는 한계

- **사이트에 없는 글자를 입력하면** 그 글자는 시스템 글꼴로 보입니다. 이 블로그에서는 검색창에 입력할 때입니다. 결과 목록의 글자는 이미 쪽 HTML 에 있는 글자라 괜찮습니다.
- **새 글자가 생기면 글꼴 파일 이름이 바뀝니다.** 새 글에 처음 나오는 글자가 하나라도 있으면 해시가 바뀌고, 다시 온 방문자도 글꼴을 새로 받습니다. 글자가 그대로면 이름도 그대로라 캐시를 씁니다.
- 글자를 여러 조각으로 나눠 쪽에 필요한 조각만 받는 방식(동적 서브셋)도 견줘 봤습니다. 처음 붙일 때(2026-11-17) 상용 글자를 92조각으로 나눈 경우 쪽 하나에서 370~505 kB 를 받아, 파일 하나를 받고 캐시에서 쓰는 지금 방식을 골랐습니다.
