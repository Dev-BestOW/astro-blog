---
pubDate: 2026-12-26
title: '혼자 운영하는 오픈소스 보안 점검 — 도메인·npm·GitHub'
description: 'DNSSEC·CAA·메일 위조 방지·npm 배포 권한·security.txt·사이트 감시를 하루에 고치고, 한 달 뒤 다시 확인했습니다.'
tags: ['devops', 'npm', 'github', 'github-actions']
topic: react-design-system
series: 'BestOW UI 만들기'
---

[BestOW UI](https://bestow-ui.com/) 는 혼자 만드는 오픈소스 디자인 시스템입니다. npm 패키지 4개, 개인 GitHub 저장소 하나, Cloudflare 에서 산 도메인 하나, GitHub Pages 로 띄운 소개 사이트가 있습니다. 2026-11-18 에 이것들의 보안 설정을 하루 동안 점검했습니다.

순서는 **읽기만 하는 점검 → 고칠 목록 → 하나씩 고치고 다시 확인** 이었습니다. 이 글은 그 목록과, 한 달쯤 지난 2026-12-13 에 다시 확인한 결과입니다. 결과는 모두 저장소 ROADMAP 의 진행 기록에 남겨 둔 것과, 이번에 명령으로 다시 본 것만 적었습니다.

## 1. 읽기만 하는 점검

먼저 아무것도 바꾸지 않고 지금 상태를 봤습니다.

- 사이트·주요 경로 200, 옛 주소·http·www 는 301
- 인증서 Let's Encrypt, 2027-02-12 까지
- 도메인: Cloudflare, 2027-11-14 만료, 이전 잠금
- 최근 Actions 실행 100번 중 실패 0
- **메일 위조 방지가 없음** — 메일을 쓰지 않는 도메인인데 MX·SPF·DMARC 가 비어 있었습니다

마지막 것은 바로 고쳤습니다. 이 도메인으로는 메일을 보내지도 받지도 않으니 "이 도메인에서 오는 메일은 모두 가짜" 라고 적어 두는 것입니다.

```text
bestow-ui.com.         MX   0 .
bestow-ui.com.         TXT  "v=spf1 -all"
_dmarc.bestow-ui.com.  TXT  "v=DMARC1; p=reject;"
```

`0 .` 은 메일을 받지 않는다는 null MX 입니다. 12-13 에 `dig @1.1.1.1` 로 다시 보니 세 값 모두 그대로였습니다.

## 2. 계정과 npm 배포 권한

- npm·GitHub·Cloudflare 계정 2단계 인증(사용자 확인)
- npm 4개 패키지의 Publishing access 를 **2FA 필수 + 토큰으로 배포 금지**로(기록의 표현은 "Require 2FA and disallow tokens")

npm 배포는 GitHub Actions 의 OIDC(Trusted Publishing)로 합니다. 배포용 토큰이 없으니 토큰 배포를 막아도 배포는 그대로 됩니다. 기록에는 "새 패키지 첫 배포 때만 잠시 해제" 라고 적어 두었습니다. 자세한 설정은 [npm Trusted Publishing 글](/posts/npm-trusted-publishing-pnpm/)에 있습니다.

## 3. GitHub 저장소 설정

`gh` 로 저장소 설정을 읽어 보니 이미 켜진 것과 꺼진 것이 섞여 있었습니다.

| 항목                                | 점검 때              | 한 일 |
| ----------------------------------- | -------------------- | ----- |
| Secret scanning · Push protection   | 켜짐                 | —     |
| Private vulnerability reporting     | 켜짐                 | —     |
| Dependabot alerts                   | 켜짐(열린 경고 0)    | —     |
| Dependabot security updates         | 꺼짐                 | 켬    |
| Actions 기본 토큰 권한              | read                 | —     |
| Actions 가 PR 을 만들고 승인하는 것 | 허용                 | 끔    |
| main 규칙                           | 삭제·force push 금지 | —     |
| deploy key · webhook                | 0                    | —     |

Actions 의 "PR 만들기·승인 허용" 은 끌 수 있었습니다. 버전 PR 과 시각 회귀 기준 이미지 커밋은 이미 별도 GitHub App 토큰으로 만들고 있어서, 기본 토큰은 PR 에 번들 크기 댓글을 다는 데만 씁니다.

### Dependabot 은 보안 PR 만

Dependabot 은 버전 올리기 PR 까지 열면 혼자서는 감당하기 어렵습니다. 그래서 보안 업데이트 PR 만 받도록 `open-pull-requests-limit: 0` 을 두었습니다(줄인 설정).

```yaml
version: 2
updates:
  - package-ecosystem: npm # pnpm 워크스페이스 전체(pnpm-lock.yaml 하나)
    directory: /
    schedule:
      interval: weekly
    open-pull-requests-limit: 0
    commit-message:
      prefix: '⬆️'
```

이렇게 둔 뒤 12-13 까지 Dependabot 이 연 PR 은 3개(glob·minimatch·cross-spawn)였고, 모두 다음 날 머지했습니다. ws 보안 경고(GHSA-37g9-w4hg-h9qr)는 `pnpm-workspace.yaml` 의 `overrides` 로 직접 올렸습니다. 이 블록은 개발 도구에만 쓰는 패키지라 배포물에는 영향이 없습니다.

```yaml
overrides:
  glob@13: ^14.0.2
  minimatch@10: ^11.0.1
  ws@8: ^8.23.0
```

## 4. 도메인: DNSSEC 와 CAA

**DNSSEC** 은 Cloudflare 에서 켜면 Cloudflare 가 서명하고, 레지스트리(`.com`)에 DS 레코드가 올라가야 끝납니다. 11-18 에 켰을 때는 서명(DNSKEY·RRSIG)만 있고 DS 는 대기 중이었고, 같은 날 올라왔습니다. 12-13 에 다시 봤습니다.

```bash
$ dig +short bestow-ui.com DS @a.gtld-servers.net
2371 13 2 960EFC5F3ABDDA22A5206DDCBCD18A882BA5C94339064E05B913034A B7427DE4

$ dig bestow-ui.com A @1.1.1.1 +dnssec | grep flags
;; flags: qr rd ra ad; QUERY: 1, ANSWER: 5, AUTHORITY: 0, ADDITIONAL: 1
```

`ad` 플래그는 리졸버가 서명을 확인했다는 뜻입니다. 기록에는 **"DNS 를 Cloudflare 밖으로 옮길 때는 먼저 끈다"** 고 적어 두었습니다.

**CAA** 는 이 도메인의 인증서를 발급해도 되는 기관을 정합니다. 인증서는 GitHub Pages 가 Let's Encrypt 로 받으니 `0 issue "letsencrypt.org"` 하나를 넣었습니다.

여기서 하나 걸렸습니다. Cloudflare 의 Universal SSL 이 켜져 있으면, Cloudflare 가 자기 인증 기관 4곳(comodoca·digicert·pki.goog·ssl.com)을 **보이지 않는 CAA 로 더합니다.** 이 도메인은 모든 레코드가 Cloudflare 프록시를 거치지 않는 DNS only 라 Universal SSL 을 쓰지 않아서 껐습니다. 그 뒤 네임서버·1.1.1.1·8.8.8.8 모두 `letsencrypt.org` 하나만 돌려주고, 사이트도 그대로 열리는 것을 확인했습니다. 12-13 에도 1.1.1.1·8.8.8.8 둘 다 `0 issue "letsencrypt.org"` 하나였습니다.

## 5. security.txt

보안 문제를 어디로 알려야 하는지 적는 표준 파일([RFC 9116](https://www.rfc-editor.org/rfc/rfc9116))을 `/.well-known/security.txt` 에 두었습니다. 연락처는 공개 이슈가 아니라 GitHub 의 비공개 취약점 신고 주소입니다.

```text
Contact: https://github.com/Dev-BestOW/BestOW-UI/security/advisories/new
Expires: 2027-11-17T15:00:00.000Z
Policy: https://github.com/Dev-BestOW/BestOW-UI/blob/main/SECURITY.md
Preferred-Languages: ko, en
Canonical: https://bestow-ui.com/.well-known/security.txt
```

두 가지가 함정이었습니다.

- **`.well-known` 은 점으로 시작하는 숨김 폴더입니다.** Actions 의 artifact 업로드는 숨김 파일을 빼는 것이 기본값이라, Pages 배포(`actions/upload-pages-artifact`)에 `include-hidden-files: true` 를 켰습니다. 그러면 `.DS_Store` 같은 다른 숨김 파일도 올라갈 수 있어서, 배포 조립 스크립트가 security.txt 가 빠졌거나 다른 숨김 파일이 섞이면 배포를 멈추게 했습니다. `.DS_Store` 를 일부러 넣어 정말 멈추는지 확인했습니다.
- **`Expires` 는 필수입니다.** RFC 9116 은 이 필드가 "MUST always be present" 이고, 날짜가 지나면 파일 내용을 "considered stale and should not be used" 라고 합니다. 소개 사이트 E2E 가 만료 30일 전부터 실패하게 해 두었습니다.

## 6. 사이트 감시

`uptime.yml` 워크플로가 6시간마다 `scripts/uptime-check.mjs` 를 돌립니다. 의존성 없이 Node 내장 `fetch`·`tls` 만 씁니다.

- 주요 주소 10개가 200 이고 내용이 비지 않았는지
- 옛 주소·http·www 3개가 301 로 넘어가는지
- 인증서가 14일 넘게 남았는지
- security.txt 의 `Expires` 가 30일 넘게 남았는지

잠깐의 네트워크 오류로 알림이 오지 않게 세 번까지 다시 시도하고, 그래도 실패하면 워크플로가 실패해 GitHub 가 메일을 보냅니다. 12-13 에 로컬에서 돌린 결과입니다.

```text
✓ http://bestow-ui.com/ → 301 https://bestow-ui.com/
✓ https://www.bestow-ui.com/ → 301 https://bestow-ui.com/
✓ https://dev-bestow.github.io/BestOW-UI/ → 301 https://bestow-ui.com/
✓ 인증서 61일 남음 (Feb 12 08:25:48 2027 GMT)
✓ security.txt 339일 남음

모두 정상 (15개)
```

### 6시간마다라고 했는데

한 달치 실행 기록을 API 로 받아 보고 예상과 다른 것을 찾았습니다. 11-18 부터 12-13 까지 예약 실행은 **42번** 이었고, 날짜별로는 하루 1번 또는 2번뿐이었습니다. cron 은 `'17 */6 * * *'`(정각을 피해 매 6시간 17분)인데 하루 4번 돈 날이 없습니다. 실패는 0번이었습니다.

GitHub 문서는 예약 실행이 부하가 높을 때 늦어지거나 빠질 수 있다고 적고 있습니다(이 블로그의 [예약 발행 기록](/posts/github-actions-cron-delay/)에서도 같은 일을 겪었습니다). 감시 주기를 6시간으로 믿으면 안 되고, 실제로는 하루 1~2번 확인하는 감시입니다. 인증서 14일·security.txt 30일처럼 여유를 넉넉히 둔 검사는 이 정도로도 충분하지만, "사이트가 내려가면 몇 시간 안에 안다" 는 기대는 하지 않습니다.

## 정리

- 읽기만 하는 점검을 먼저 하면, 이미 켜진 것과 꺼진 것이 갈려 할 일이 작아집니다. 이번에 실제로 바꾼 것은 메일 위조 방지 레코드, Dependabot security updates, Actions PR 권한, DNSSEC, CAA, security.txt, 사이트 감시였습니다.
- DNSSEC·CAA 처럼 나중에 구성을 바꿀 때 문제가 되는 설정은 "무엇을 바꾸기 전에 먼저 끈다" 까지 기록에 남겼습니다.
- 감시를 만들었으면 실제로 얼마나 자주 도는지 한 번은 세어 봐야 합니다. 이 감시는 하루 4번이 아니라 1~2번 돌고 있었습니다.
