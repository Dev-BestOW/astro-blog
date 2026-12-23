import { siteConfig } from '../config';

// 구조화 데이터의 작성자 — 글(작성자·발행자)과 소개 쪽이 같은 `@id` 로 한 사람을 가리킨다.
const about = `${siteConfig.url}/about/`;

export const authorPerson = {
  '@type': 'Person',
  '@id': `${about}#person`,
  name: siteConfig.author,
  url: about,
  // 같은 사람의 공개 계정 — 이름이 비슷한 다른 대상(Bestow Inc 등)과 가른다
  sameAs: ['https://github.com/Dev-BestOW'],
};
