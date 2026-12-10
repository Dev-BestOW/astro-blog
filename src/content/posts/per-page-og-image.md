---
pubDate: 2026-12-06
title: 'OG 이미지 쪽마다 자동 생성 — 빌드된 h1 을 Chrome 으로 찍기'
description: '문서 28쪽의 링크 미리보기를 스크립트로 만들고, 제목이 바뀌면 E2E 가 다시 찍으라고 알려 주게 했습니다.'
tags: ['seo', 'playwright', 'nextjs']
topic: search-blog
series: 'BestOW UI 만들기'
draft: false
---

[BestOW UI](https://bestow-ui.com/) 소개 사이트에는 함수 문서·컴포넌트 문서·비교·변경 기록 등 문서 쪽이 28개 있습니다. 처음에는 이 쪽들이 모두 첫 화면과 같은 링크 미리보기 이미지(`og.png`) 하나를 썼습니다. 어느 쪽 주소를 공유해도 미리보기 그림이 같았습니다.

이 글은 쪽마다 다른 OG 이미지를 **빌드된 쪽에서 글을 읽어 자동으로 찍고**, 제목이 바뀌었는데 다시 찍지 않으면 테스트가 실패하게 만든 과정입니다.

## 왜 쪽마다 달라야 하나

네이버 서치어드바이저 웹마스터 가이드 "콘텐츠 마크업" 쪽은 `og:image` 가 검색 결과에서 쪽을 대표하는 섬네일로 쓰일 수 있다고 하면서, 다음을 확인하라고 합니다.

> 이미지 크기가 150x150 보다 커야 합니다.
> 이미지 파일 사이즈 크기가 5,000 byte 이상이어야 합니다.
> 이미지 가로:세로 비율이 3:1을 넘지 않아야 합니다.
> 각 문서를 대표할 수 있는 고유 이미지인지 확인해주세요. 서로 다른 페이지에 중복하여 출현하는 이미지 또는 사이트 전체에 반복되는 로고 등의 이미지, 홍보 배너성 이미지의 경우 개별 페이지를 대표하는 이미지로 볼 수 없거나 … 검색엔진이 사용하지 않는 경우가 있습니다.

마지막 항목이 우리 경우였습니다. 28쪽이 같은 이미지를 쓰면 "사이트 전체에 반복되는 이미지" 가 됩니다.

## 방법 고르기

쪽마다 이미지를 손으로 그리는 것은 28쪽이면 할 만하지만, 쪽 제목을 고칠 때마다 다시 그려야 합니다. 그래서 다음 조건을 정했습니다.

- 이미지에 들어갈 글은 **빌드된 쪽에서** 읽는다. 따로 목록을 두면 쪽 제목과 어긋난다.
- 템플릿은 HTML 하나로 두고, 시스템 Chrome 으로 1200×630 스크린샷을 찍는다. 새 의존성은 들이지 않는다(이미 E2E 용 Playwright 가 있다).
- 찍은 결과(PNG)는 저장소에 커밋한다. 배포 빌드에서 브라우저를 띄우지 않는다.

## 1. 빌드된 쪽에서 글 읽기

사이트는 Next.js 정적 export 라 `apps/site/out/<경로>/index.html` 에 완성된 HTML 이 있습니다. 여기서 세 가지를 읽습니다(줄인 코드).

```js
function pageText(path) {
  const html = readFileSync(fromRoot(`apps/site/out${path}index.html`), 'utf8');
  const h1 = decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '');
  if (!h1) throw new Error(`${path}: h1 을 찾지 못했어요`);
  const crumbs =
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(([, json]) => JSON.parse(json))
      .find((data) => data['@type'] === 'BreadcrumbList')
      ?.itemListElement.map((item) => item.name) ?? [];
  const [title, sub] = h1.split(' — ');
  // …
}
```

- **h1**: 이미지의 큰 제목. 문서 쪽 제목은 "주제 — 부제" 형식이라 `—` 앞을 제목, 뒤를 부제로 나눕니다.
- **이동 경로**: 쪽에 이미 있는 `BreadcrumbList` 구조화 데이터에서 가운데 이름("서식·검증 함수" 등)을 꺼내 작은 머리말로 씁니다.
- **꼬리표**: 함수 문서면 `@bestow-ui/korean-utils`, 컴포넌트 문서면 컴포넌트 이름.

어떤 쪽을 찍을지는 빌드된 `sitemap.xml` 에서 고릅니다. 첫 화면은 기존 `og.png` 를 그대로 쓰고, Storybook 은 이 앱 밖이라 뺍니다.

## 2. 템플릿 하나로 찍기

`scripts/og-page.html` 에 `window.render(data)` 함수를 두고, Playwright 로 한 탭을 열어 쪽마다 글만 바꿔 넣고 찍습니다.

```js
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(new URL('./og-page.html', import.meta.url).href);
for (const path of paths) {
  const { h1, render } = pageText(path);
  await page.evaluate((data) => window.render(data), render);
  await page.evaluate(() => document.fonts.ready);
  // 제목이 넘쳐 잘리면 찍지 않는다 — 글자를 줄이거나 템플릿을 고친다
  const overflow = await page.evaluate(() => {
    const body = document.querySelector('.body');
    return body.scrollHeight > body.clientHeight + 1;
  });
  if (overflow) throw new Error(`${path}: 제목이 이미지 칸을 넘쳐요 — scripts/og-page.html 확인`);
  await page.screenshot({ path: fromRoot(`apps/site/public/${ogImageFile(path)}`) });
  manifest[path] = h1;
}
```

신경 쓴 점은 두 가지입니다.

- **글꼴을 기다립니다.** `document.fonts.ready` 전에 찍으면 대체 글꼴로 찍힐 수 있습니다.
- **넘치면 실패합니다.** 긴 제목이 칸 밖으로 잘린 이미지는 아예 만들지 않습니다. 눈으로 28장을 다 보지 않아도 잘림은 스크립트가 잡습니다.

찍기 전에 이미지 폴더를 비웁니다. 쪽을 지웠을 때 옛 이미지가 남지 않게 하려는 것입니다. 결과는 28장, 장당 약 35 KB 입니다. 네이버가 말한 5,000 byte 보다 충분히 큽니다.

## 3. 메타 태그 연결

쪽 경로에서 이미지 경로를 만드는 규칙은 하나로 정했습니다. `/korean-utils/phone-number/` 는 `og/korean-utils-phone-number.png` 입니다. 사이트의 메타데이터 함수와 찍는 스크립트가 같은 규칙을 씁니다. `og:image` 와 JSON-LD 의 `image` 가 모두 이 주소를 가리킵니다.

## 4. 다시 찍기를 잊지 않게 — E2E

자동으로 찍는 스크립트가 있어도, **제목을 고치고 스크립트를 안 돌리면** 이미지에는 옛 제목이 남습니다. 그래서 찍을 때 쓴 h1 을 `og-manifest.json` 에 남기고, 사이트 E2E 가 지금 쪽의 h1 과 비교하게 했습니다(줄인 코드).

```ts
test('문서 쪽마다 자기 OG 이미지가 있고 지금 제목으로 찍혀 있다', async ({ page, request }) => {
  // manifest 의 쪽 목록 = sitemap 의 쪽 목록(첫 화면·Storybook 제외)
  expect(Object.keys(manifest).sort(), '다시 찍기: pnpm build-site && node scripts/generate-og.mjs pages')
    .toEqual([...paths].sort());
  for (const path of paths) {
    await page.goto(path);
    const h1 = (await page.getByRole('heading', { level: 1 }).textContent())?.trim();
    expect(manifest[path], `${path} 제목이 바뀌었어요 — …`).toBe(h1);
    // og:image 가 이 쪽 이미지를 가리키고, 200 이고, 5,000 byte 를 넘는다
  }
  expect(images.size).toBe(paths.length); // 모든 쪽의 이미지가 서로 다르다
});
```

이 테스트가 잡는 경우는 네 가지입니다.

| 실수                           | 실패 메시지                          |
| ------------------------------ | ------------------------------------ |
| 쪽을 더했는데 안 찍음          | 쪽 목록이 다름 + 다시 찍는 명령      |
| 제목을 고쳤는데 안 찍음        | "제목이 바뀌었어요" + 다시 찍는 명령 |
| 이미지 파일이 없거나 너무 작음 | 200·5,000 byte 검사                  |
| 두 쪽이 같은 이미지를 가리킴   | 이미지 개수 ≠ 쪽 개수                |

실패 메시지에 다시 찍는 명령을 넣어 두어서, 실패를 본 사람이 무엇을 하면 되는지 바로 알 수 있습니다.

## 정리

- 쪽마다 다른 이미지가 필요한 이유는 네이버 가이드의 "고유 이미지" 조건이었습니다.
- 글은 빌드된 HTML 의 h1·이동 경로에서 읽어, 쪽 제목과 이미지가 어긋날 틈을 없앴습니다.
- 템플릿 하나 + 시스템 Chrome 스크린샷으로 새 의존성 없이 찍었고, 칸을 넘치면 실패하게 했습니다.
- 찍을 때의 제목을 기록해 두고 E2E 가 비교하니, 다시 찍기를 잊어도 PR 에서 걸립니다.

이미지가 실제로 검색 결과 섬네일로 쓰일지는 검색엔진이 정합니다. 이 작업으로 할 수 있는 것은 가이드가 말한 조건을 갖추는 데까지입니다.
