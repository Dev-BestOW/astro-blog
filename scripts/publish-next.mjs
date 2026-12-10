// 예약 발행: content-queue/에서 다음 글 1편을 꺼내 src/content/posts/로 이동한다.
// - 발행 순서: 파일명 오름차순(예: 001-..., 002-...). 선행 숫자 접두어(`\d+[-_]`)는
//   목적지 slug에서 제거해 URL을 깔끔하게 만든다.
// - pubDate: 프론트매터의 pubDate를 "발행일(KST)"로 덮어쓴다(없으면 삽입).
// - 큐가 비면 아무것도 하지 않고 정상 종료(exit 0) → 워크플로가 커밋을 건너뛴다.
// - 하루 한 편: posts/ 에 pubDate 가 오늘(KST)인 글이 있으면 아무것도 하지 않고 정상 종료(같은 방식으로 커밋을 건너뛴다).
// - 주제(topic)가 없거나 목록 밖이면 옮기지 않고 실패(exit 1) — 그대로 posts/ 로 가면 배포 빌드가 스키마에서 깨진다.
//   대기열은 Cloudflare 빌드 대상이 아니고 main 에선 CI 가 안 돌아, 사람이 pnpm check 를 빠뜨렸을 때의 마지막 관문이다.
// GitHub Actions(.github/workflows/daily-post.yml)에서 매일 실행된다. 로컬 테스트: `node scripts/publish-next.mjs`.

import { readdir, readFile, writeFile, unlink, access } from 'node:fs/promises';
import { join } from 'node:path';
import { checkTopic, readField } from './check-meta.mjs';

const QUEUE_DIR = 'content-queue';
const POSTS_DIR = 'src/content/posts';

// KST(UTC+9) 기준 오늘 날짜 YYYY-MM-DD
function kstToday() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

const files = (await readdir(QUEUE_DIR).catch(() => []))
  .filter((f) => /\.mdx?$/.test(f) && f.toLowerCase() !== 'readme.md')
  .sort();

if (files.length === 0) {
  console.log(`큐가 비어 있습니다(${QUEUE_DIR}/). 발행할 글 없음 — 종료.`);
  process.exit(0);
}

const today = kstToday();

// 하루 한 편: pubDate 가 오늘(KST)인 글이 이미 있으면 건너뛴다. 예약 실행이 늦게 와서(GitHub 가 몇 시간 늦추거나 빠뜨림)
// 손으로 Run workflow 를 누른 날, 늦은 예약 실행이 다음 글까지 내보내지 않게 한다(2026-12-01). 손으로 쓴 글을 오늘 날짜로 올린 날도 같다.
const publishedToday = [];
for (const name of await readdir(POSTS_DIR)) {
  if (!/\.mdx?$/.test(name)) continue;
  const head =
    (await readFile(join(POSTS_DIR, name), 'utf8')).match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  if (head.match(/^pubDate:\s*['"]?(\d{4}-\d{2}-\d{2})/m)?.[1] === today) publishedToday.push(name);
}
if (publishedToday.length > 0) {
  console.log(
    `오늘(${today}) 이미 발행한 글이 있습니다: ${publishedToday.join(', ')} — 하루 한 편이라 건너뜀.`,
  );
  process.exit(0);
}

const src = files[0];
let content = await readFile(join(QUEUE_DIR, src), 'utf8');

// 프론트매터 존재 확인
if (!/^---\r?\n[\s\S]*?\r?\n---/.test(content)) {
  console.error(`프론트매터(---)를 찾지 못함: ${src}. 발행 중단.`);
  process.exit(1);
}

// 주제 확인 — 문제가 있으면 아무것도 옮기지 않는다(워크플로가 실패로 보여 알아챌 수 있게)
const topicProblems = checkTopic(readField(content, 'topic'));
if (topicProblems.length) {
  console.error(`${QUEUE_DIR}/${src}: ${topicProblems.join(', ')}. 발행 중단.`);
  process.exit(1);
}

// pubDate를 발행일로 설정(있으면 교체, 없으면 frontmatter 첫 줄 뒤 삽입)
if (/^pubDate:.*$/m.test(content)) {
  content = content.replace(/^pubDate:.*$/m, `pubDate: ${today}`);
} else {
  content = content.replace(/^---\r?\n/, `---\npubDate: ${today}\n`);
}

// 목적지 slug: 선행 정렬 접두어 제거(001-foo.md → foo.md)
const dest = src.replace(/^\d+[-_]/, '');

if (await exists(join(POSTS_DIR, dest))) {
  console.error(`이미 존재하는 글과 파일명 충돌: ${POSTS_DIR}/${dest}. 발행 중단(덮어쓰기 방지).`);
  process.exit(1);
}

await writeFile(join(POSTS_DIR, dest), content);
await unlink(join(QUEUE_DIR, src));

console.log(`발행: ${QUEUE_DIR}/${src} → ${POSTS_DIR}/${dest} (pubDate=${today})`);
