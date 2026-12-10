---
pubDate: 2026-12-05
title: '변경 기록 쪽 자동 생성 — changesets 와 git 태그 날짜'
description: 'npm 배포 기록을 빌드 때 읽어 날짜별 한국어 쪽으로 그렸습니다. 얕은 clone 에서 날짜가 틀어지는 함정도 정리합니다.'
tags: ['changesets', 'nextjs', 'git']
topic: react-design-system
series: 'BestOW UI 만들기'
draft: false
---

React 디자인 시스템 [BestOW UI](https://bestow-ui.com/) 는 패키지 네 개(react·tokens·korean-utils·icons)를 npm 에 배포합니다. 버전 관리는 [changesets](https://github.com/changesets/changesets) 로 하고, changesets 가 패키지마다 `CHANGELOG.md` 를 만들어 줍니다.

문제는 이 기록이 **패키지 폴더 네 곳에 흩어져 있고, 날짜가 없다**는 점이었습니다. "지난 배포에서 무엇이 바뀌었나" 를 보려면 GitHub 에서 파일 네 개를 열어 봐야 했습니다. 그래서 소개 사이트에 [`/changelog/`](https://bestow-ui.com/changelog/) 쪽을 만들었습니다. 이 글은 그 쪽을 빌드 때 만드는 방법과, CI 에서 날짜가 틀어질 뻔한 함정을 정리합니다.

## 무엇을 만들었나

- 패키지 4개의 `CHANGELOG.md` 를 **빌드 때** 읽습니다(소개 사이트는 Next.js 정적 export).
- 배포 날짜별로 묶어 최근 것부터 보여 줍니다. 같은 날 여러 패키지를 배포했으면 한 날짜 아래에 모입니다.
- 항목은 종류별로 나눕니다: "업그레이드할 때 확인할 변경"(major)·"새 기능"(minor)·"고친 것"(patch).
- 버전마다 id 를 달아 `/changelog/#react-2.2.0` 처럼 바로 열 수 있습니다.

글은 changeset 파일에 처음부터 한국어로 쓰기 때문에 번역할 것이 없었습니다. 남은 일은 **읽고, 날짜를 붙이고, 그리는 것** 세 가지였습니다.

## 1. CHANGELOG.md 읽기

changesets 가 만드는 형식은 단순합니다.

```md
## 2.2.0

### Minor Changes

- 198897f: `MultiCombobox` 추가 — 입력해서 거르며 여러 개를 고르는 선택 상자.

  - 고른 값은 입력창 안의 칩(Tag)으로, 고른 순서대로 보인다. …

### Patch Changes

- a1fb2bd: Calendar·DatePicker·DateRangePicker 에서 토요일을 선택하면 … 문제 수정.
- Updated dependencies [7a57c90]
```

(react 2.2.0 기록에서 줄였습니다.) `## 버전` → `### 종류` → `- 항목` 순서이고, 새 버전이 위에 있습니다. 줄 단위로 훑으면서 이 세 가지만 구분하면 됩니다. 실제 코드에서 두 가지를 걸러 냅니다.

- 항목 앞의 커밋 해시(`c28dc18: `)는 뗍니다. 독자에게는 의미가 없습니다.
- `Updated dependencies` 항목은 뺍니다. 다른 패키지 버전에 맞춰 올렸다는 뜻이라, 그 내용은 원래 패키지 항목에 이미 있습니다.

모르는 `###` 제목이 나오면 빌드를 멈추게 했습니다. changesets 형식이 바뀌었을 때 조용히 항목이 사라지는 것보다 빌드가 실패하는 편이 낫다고 봤습니다.

## 2. 날짜 붙이기 — git 태그의 커밋 날짜

`CHANGELOG.md` 에는 날짜가 없습니다. 대신 changesets 는 배포할 때 `@bestow-ui/react@2.2.0` 같은 git 태그를 만듭니다. 그 태그가 가리키는 커밋의 날짜를 배포일로 썼습니다(줄인 코드).

```ts
function releaseDate(root: string, pkg: string, dir: string, version: string): string {
  const tag = `refs/tags/${pkg}@${version}`;
  try {
    return git(root, ['log', '-1', '--format=%cs', tag]);
  } catch {
    // 태그가 없는 버전 — CHANGELOG 에 이 버전 제목이 처음 들어간 커밋의 날짜
    const added = git(root, [
      'log', '--reverse', '--format=%cs',
      `-S## ${version}`, '--', `packages/${dir}/CHANGELOG.md`,
    ]);
    const date = added.split('\n')[0];
    if (!date) throw new Error(`${pkg}@${version}: 태그도, CHANGELOG 에 들어간 커밋도 찾지 못했어요`);
    return date;
  }
}
```

`%cs` 는 커밋 날짜를 `YYYY-MM-DD` 로 줍니다. 태그가 없는 경우를 따로 둔 이유가 있습니다. 새 패키지의 첫 버전(icons 0.1.0, korean-utils 0.1.0)은 npm Trusted Publishing 을 설정하기 전이라 로컬에서 손으로 배포했고, 그래서 태그가 없습니다. 이때는 `git log -S` 로 CHANGELOG 에 `## 0.1.0` 이라는 글자가 **처음 들어간 커밋**을 찾습니다.

지금 기록은 51개 버전이고, 그중 49개가 태그로, 2개가 이 방법으로 날짜를 얻습니다.

## 3. 함정 — CI 의 얕은 clone

로컬에서 잘 되던 날짜가 CI 에서는 틀어질 수 있습니다. `actions/checkout` 은 기본으로 **커밋 하나만** 받기 때문입니다(`fetch-depth: 1`). 그러면 태그도, 옛 커밋도 없어서 위 함수가 엉뚱한 값을 내거나 실패합니다.

틀린 날짜가 배포되는 것을 막으려고, 기록이 얕으면 빌드를 아예 멈추게 했습니다.

```ts
if (git(root, ['rev-parse', '--is-shallow-repository']) === 'true') {
  throw new Error(
    'git 기록이 얕아(shallow) 배포 날짜를 알 수 없어요 — actions/checkout 에 fetch-depth: 0 이 필요해요',
  );
}
```

그리고 사이트를 빌드하는 workflow 두 곳(PR 의 E2E job, Pages 배포 job)에 `fetch-depth: 0` 을 넣었습니다.

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
```

전체 기록을 받으면 checkout 이 조금 느려지지만, 날짜가 조용히 틀리는 것보다 낫다고 판단했습니다.

## 4. 그리기 — 쓰는 문법만 직접

항목 안에는 마크다운이 들어 있습니다(`코드`, **굵게**, 링크, 들여쓴 하위 목록). 마크다운 라이브러리를 들이는 대신, CHANGELOG 에서 실제로 쓰는 문법만 직접 그렸습니다. 모르는 문법은 지우지 않고 글자 그대로 보이게 했습니다.

직접 그리다 보니 한 가지 함정이 있었습니다. korean-utils 의 마스킹 함수 설명에 이런 예시가 있습니다.

```md
`maskPhoneNumber`(010-****-5678)·`maskResidentNumber`(900101-1******)
```

단순한 `\*\*(.+?)\*\*` 규칙이면 `****` 나 `******` 를 굵게 표시로 잘못 읽습니다. 그래서 **앞뒤가 별표가 아닌 `**` 쌍**만 굵게로 보게 했습니다.

```ts
// 굵게는 앞뒤가 별표가 아닌 ** 쌍만 — 주민번호 가림 예시(900101-1******)의 별표를 굵게로 잘못 읽지 않게
/(?<!\*)\*\*([^*\s](?:[^*]*[^*\s])?)\*\*(?!\*)/
```

(실제 코드는 코드·링크·맨 주소와 함께 한 정규식으로 묶여 있고, 여기에는 굵게 부분만 옮겼습니다.)

읽기·그리기 규칙은 단위 테스트 8개로 고정했습니다. 커밋 해시 제거, Updated dependencies 제외, 모르는 제목에서 멈추기, 가림 별표 같은 경우를 일부러 망가뜨려서 테스트가 실패하는지도 확인했습니다.

## 5. 쪽 날짜와 검색

변경 기록 쪽은 "마지막 수정" 날짜를 가장 최근 배포일로 둡니다. 이 날짜를 세 곳이 같이 씁니다.

- 쪽 머리에 보이는 날짜
- 구조화 데이터(JSON-LD `TechArticle` 의 `dateModified`)
- 사이트맵 `<lastmod>`

구글 문서는 화면에 보이는 날짜를 두고 구조화 데이터와 맞추라고 안내합니다("Ensure that the date … match between the equivalent user-visible and structured values" — [Influence your byline dates](https://developers.google.com/search/docs/appearance/publication-dates)). 세 값을 한 함수에서 받아 쓰면 어긋날 일이 없습니다. 빌드한 날이 아니라 배포한 날이라서, 배포가 없으면 lastmod 도 바뀌지 않습니다.

## 정리

| 할 일                    | 방법                                         |
| ------------------------ | -------------------------------------------- |
| 흩어진 CHANGELOG 모으기  | 빌드 때 4개 파일을 읽어 버전별로 나눔        |
| 날짜 붙이기              | git 태그 커밋 날짜, 태그 없으면 `git log -S` |
| CI 에서 날짜 틀어짐 막기 | 얕은 clone 이면 빌드 실패 + `fetch-depth: 0` |
| 마크다운 그리기          | 쓰는 문법만 직접, 가림 별표 예외             |
| 검색용 날짜              | 화면·JSON-LD·사이트맵 lastmod 를 한 값으로   |

changesets 를 쓰는 라이브러리라면 이미 필요한 재료(CHANGELOG 와 태그)가 다 있습니다. 읽어서 한 쪽에 모으기만 하면 됩니다.
