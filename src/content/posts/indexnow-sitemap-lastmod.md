---
pubDate: 2026-12-07
title: 'IndexNow 로 바뀐 쪽만 알리기 — 사이트맵 lastmod 비교'
description: '배포 전 지금 사이트맵과 새 사이트맵을 견줘 네이버에 보낼 주소를 골랐습니다. 빌드 날짜를 lastmod 로 쓰면 안 되는 이유도 다룹니다.'
tags: ['seo', 'github-actions', 'naver']
topic: search-blog
series: 'BestOW UI 만들기'
draft: false
---

[IndexNow](https://www.indexnow.org/) 는 "이 주소가 새로 생겼거나 바뀌었다" 를 검색엔진에 바로 알리는 프로토콜입니다. 네이버도 참여합니다. [BestOW UI](https://bestow-ui.com/) 소개 사이트는 GitHub Pages 에 배포되는데, 배포할 때마다 **실제로 바뀐 쪽만** 골라 IndexNow 로 보내게 만들었습니다.

어려운 부분은 보내는 코드가 아니라 **무엇이 바뀌었는지 아는 것**이었습니다. 이 글은 사이트맵의 `<lastmod>` 를 비교해 그 목록을 만든 방법입니다.

## IndexNow 문서에서 확인한 것

[IndexNow 문서](https://www.indexnow.org/documentation)·[FAQ](https://www.indexnow.org/faq) 에서 설계에 필요한 내용을 먼저 확인했습니다.

- 한 곳에 보내면 참여한 다른 검색엔진과 나눕니다("submitted URLs will be automatically shared with all other participating search engines").
- **바뀐 것만 보냅니다**: "Submit only when content has changed. Do not resubmit unchanged URLs." 여기서 바뀐 것은 새로 생김·고침·지움입니다.
- 한 번에 1만 개까지 보낼 수 있습니다.
- 응답 코드: 200 받음, 202 받음(키 확인 대기), 403 키가 맞지 않음, 422 주소나 키 형식이 맞지 않음, 429 너무 잦음(스팸 가능성).
- FAQ 의 참여 엔드포인트 목록에 api.indexnow.org·Bing·Naver·Yandex 등은 있고, 구글은 없습니다.

나눠 준다고 되어 있지만, 주 대상인 네이버(`searchadvisor.naver.com/indexnow`)에는 직접 보내고 공용 `api.indexnow.org` 에도 보냈습니다. 그리고 IndexNow 는 색인을 보장하지 않고 사이트맵을 대신하지도 않습니다. 사이트맵은 그대로 둡니다.

## "바뀐 쪽" 을 어떻게 알까

배포 workflow 는 매번 사이트 전체를 다시 빌드합니다. 빌드 결과만 보면 어느 쪽이 바뀌었는지 알 수 없습니다. 방법은 두 가지를 생각했습니다.

1. git diff 로 바뀐 소스 파일을 보고 쪽을 추리기 — 한 데이터 파일이 여러 쪽에 쓰이고, 공용 컴포넌트를 고치면 모든 쪽 HTML 이 바뀝니다. 추리는 규칙이 복잡해집니다.
2. **사이트맵 두 개를 비교하기** — 지금 배포된 사이트맵과 새로 빌드한 사이트맵을 견줍니다.

2번을 골랐습니다. 대신 조건이 하나 붙습니다. **`<lastmod>` 가 정말로 글을 고친 날이어야 합니다.**

## lastmod 를 빌드 날짜로 두면 안 되는 이유

Next.js `sitemap.ts` 에서 `lastModified: new Date()` 처럼 빌드 시각을 넣는 예가 흔합니다. 그러면 배포할 때마다 모든 쪽의 lastmod 가 바뀌고, 비교하면 **매번 모든 쪽**이 "바뀐 쪽" 이 됩니다. FAQ 가 하지 말라는 일입니다.

구글도 같은 이야기를 합니다. [사이트맵 문서](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)는 lastmod 를 "consistently and verifiably … accurate" 할 때만 쓰고, 쪽의 마지막 **의미 있는** 수정을 나타내야 한다고 합니다(본문·구조화 데이터·링크를 고친 것은 의미 있고, 저작권 연도를 바꾼 것은 아님).

그래서 문서 쪽마다 "마지막 수정" 날짜를 데이터 파일에 적어 두고, 글을 고친 쪽만 그날로 올리게 했습니다. 이 날짜 하나를 세 곳이 같이 씁니다.

- 쪽 머리에 보이는 날짜
- JSON-LD `dateModified`
- 사이트맵 `<lastmod>`

```ts
// apps/site/app/sitemap.ts (줄인 코드)
const pages: { path: string; modified?: string }[] = [
  { path: '/' },
  { path: '/korean-utils/' },
  ...guides.map((guide) => ({ path: `/korean-utils/${guide.slug}/`, modified: guideDatesFor(guide).modified })),
  { path: '/compare/', modified: compareDates.modified },
  { path: '/changelog/', modified: changelogDates().modified },
  // …
];
return pages.map(({ path, modified }) => ({
  url: `${site}${path}`,
  ...(modified ? { lastModified: modified } : {}),
}));
```

첫 화면이나 목록 쪽처럼 "고친 날" 이 따로 없는 쪽에는 lastmod 를 달지 않습니다. 없는 날짜를 지어내지 않기 위해서입니다.

## 비교 규칙

```js
/** 옛·새 sitemap 을 비교해 알릴 주소 — 새로 생김·없어짐·lastmod 바뀜(둘 다 있을 때만) */
export function changedUrls(oldXml, newXml) {
  const before = parseSitemap(oldXml);
  const after = parseSitemap(newXml);
  const urls = [];
  for (const [loc, lastmod] of after) {
    if (!before.has(loc)) urls.push(loc);
    else if (lastmod && before.get(loc) && lastmod !== before.get(loc)) urls.push(loc);
  }
  for (const loc of before.keys()) if (!after.has(loc)) urls.push(loc);
  return urls.filter((url) => url.startsWith(`${ORIGIN}/`));
}
```

"lastmod 가 둘 다 있을 때만" 이라는 조건이 중요했습니다. 이 기능을 넣는 첫 배포에는 지금 떠 있는 사이트맵에 lastmod 가 하나도 없습니다. 없음 → 있음을 "바뀜" 으로 보면 첫 배포에 30쪽을 한꺼번에 보냅니다. 바뀌었는지 모르는 주소는 보내지 않는 쪽을 택했습니다.

## workflow 에 넣기 — 비교는 배포 전, 보내기는 배포 뒤

순서가 중요합니다. 배포가 끝나면 옛 사이트맵이 사라지므로 **비교는 배포 전에** 해야 합니다. 반대로 검색엔진이 쪽을 가져가려면 새 쪽이 떠 있어야 하므로 **보내기는 배포 뒤**입니다.

```yaml
# build job — 아직 옛 sitemap 이 떠 있을 때 비교
- name: Find changed pages (IndexNow)
  id: indexnow
  run: echo "urls=$(node scripts/indexnow.mjs changed pages-dist/sitemap.xml)" >> "$GITHUB_OUTPUT"

# deploy job — 배포 뒤 보내기
- name: Notify IndexNow
  if: needs.build.outputs.indexnow-urls != '[]'
  run: node scripts/indexnow.mjs submit
  env:
    INDEXNOW_URLS: ${{ needs.build.outputs.indexnow-urls }}
```

보내기 쪽에서 신경 쓴 점은 세 가지입니다.

- **키 파일을 기다립니다.** 검색엔진은 `https://bestow-ui.com/<키>.txt` 를 읽어 소유를 확인하는데, Pages 배포가 CDN 에 퍼지기 전에 보내면 키를 못 찾습니다(403). 15초 간격으로 최대 5분 동안 키 파일이 보이는지 확인한 뒤 보냅니다.
- **실패해도 배포를 실패로 만들지 않습니다.** 배포는 이미 끝났습니다. 200·202 가 아니면 경고(annotation)만 남깁니다.
- **지금 사이트맵을 못 읽으면 아무것도 보내지 않습니다.** 무엇이 바뀌었는지 모르기 때문입니다.

## 결과

11/25 에 사업자등록번호 문서 한 쪽에 표를 더해 배포했습니다. 그 쪽의 "마지막 수정" 만 11/25 로 올렸고, 배포 실행에서 "Notify IndexNow" 단계가 성공했습니다. 보낸 주소는 `/korean-utils/business-number/` 하나였고 경고는 없었습니다.

네이버 서치어드바이저에서 IndexNow 로 받은 기록을 확인하려 했지만, 화면에 그런 메뉴는 없었습니다(요청 메뉴는 웹 페이지 수집·검색 제외·RSS·사이트맵 제출). 그래서 전송 확인은 workflow 결과와 경고로만 합니다.

구글은 IndexNow 참여 목록에 없으므로, 구글에는 같은 정보가 사이트맵 lastmod 로 갑니다. 날짜를 정확하게 맞춰 둔 것이 두 검색엔진 모두에 쓰이는 셈입니다.

## 정리

- IndexNow 는 "바뀐 것만" 보내라고 합니다. 그러려면 바뀐 것을 알아야 합니다.
- 사이트맵 두 개를 비교하는 방법은 단순하지만, **lastmod 가 실제로 고친 날**이어야 성립합니다. 빌드 날짜를 넣으면 매번 모든 쪽을 보내게 됩니다.
- 비교는 배포 전(옛 사이트맵이 있을 때), 보내기는 배포 뒤(키 파일이 보일 때)입니다.
- 처음 도입하는 배포처럼 바뀌었는지 모르는 경우에는 보내지 않습니다.
