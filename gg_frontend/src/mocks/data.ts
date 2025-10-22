import { Game, User } from '../types';

/**
 * 개발 및 테스트에 사용될 50개의 모의 게임 데이터 배열입니다.
 */
export const mockGames: Game[] = Array.from({ length: 50 }, (_, i) => ({
  id: `game-${i + 1}`,
  title: `멋진 모험 ${i + 1}`,
  coverUrl: `https://picsum.photos/seed/${i + 1}/400/225`,
  genres: ['어드벤처', 'RPG', '액션'].slice(0, Math.floor(Math.random() * 3) + 1),
  rating: parseFloat((Math.random() * (5 - 3) + 3).toFixed(1)),
  price: i % 3 === 0 ? null : parseFloat((Math.random() * 60).toFixed(2)),
  releaseDate: `2023-10-${String(i + 1).padStart(2, '0')}`,
  description: '이것은 멋진 어드벤처 게임을 위한 모의 설명입니다. 광활한 세계를 탐험하고, 장대한 몬스터와 싸우고, 고대의 비밀을 밝혀내세요. 당신의 여정이 기다리고 있습니다!',
  screenshots: [
    `https://picsum.photos/seed/a${i + 1}/1920/1080`,
    `https://picsum.photos/seed/b${i + 1}/1920/1080`,
    `https://picsum.photos/seed/c${i + 1}/1920/1080`,
  ],
}));

/**
 * 개발 및 테스트에 사용될 모의 사용자 데이터입니다.
 */
export const mockUser: User = {
  username: 'Gamer123',
  avatarUrl: 'https://i.pravatar.cc/150?u=gamer123',
};
