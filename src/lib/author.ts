import { siteConfig } from '../config';

// 구조화 데이터의 작성자 — 글(작성자·발행자)과 소개 쪽이 같은 `@id` 로 한 사람을 가리킨다.
const about = `${siteConfig.url}/about/`;

export const authorPerson = {
  '@type': 'Person',
  '@id': `${about}#person`,
  name: siteConfig.author,
  url: about,
};
