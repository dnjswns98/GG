// import { Game, Genre } from '@/features/game/types';
// import type { User } from '@/features/profile/types';

// const mockGenres: Genre[] = [
//   { genre_id: 1, genre_name: '어드벤처' },
//   { genre_id: 2, genre_name: 'RPG' },
//   { genre_id: 3, genre_name: '액션' },
//   { genre_id: 4, genre_name: '전략' },
//   { genre_id: 5, genre_name: '인디' },
// ];

// /**
//  * 개발 및 테스트에 사용될 50개의 모의 게임 데이터 배열입니다.
//  * 새로운 Game 인터페이스에 맞춰 업데이트되었습니다.
//  */
// export const mockGames: Game[] = Array.from({ length: 50 }, (_, i) => {
//   const initial_price = Math.floor(Math.random() * 6000) + 1000;
//   const discount = i % 4 === 0 ? 0 : Math.floor(Math.random() * 50) + 10;
//   const final_price = initial_price * (1 - discount / 100);

//   return {
//     game_id: i + 1,
//     game_name: `멋진 모험 ${i + 1}`,
//     header_image: `https://picsum.photos/seed/${i + 1}/400/225`,
//     genres: mockGenres.slice(0, Math.floor(Math.random() * 3) + 1).map(g => g.genre_name), // Genre 객체를 문자열로 변환
//     rating: parseFloat((Math.random() * (10 - 3) + 3).toFixed(1)),
//     game_initial_price: initial_price,
//     game_discount: discount,
//     game_final_price: final_price, // 수정: gmae → game
//     release_date: new Date(2023, 9, (i + 1)).toISOString(),
//     game_description: '이것은 멋진 어드벤처 게임을 위한 모의 설명입니다. 광활한 세계를 탐험하고, 장대한 몬스터와 싸우고, 고대의 비밀을 밝혀내세요. 당신의 여정이 기다리고 있습니다!',
//     screenshots: [
//       `https://picsum.photos/seed/a${i + 1}/1920/1080`,
//       `https://picsum.photos/seed/b${i + 1}/1920/1080`,
//       `https://picsum.photos/seed/c${i + 1}/1920/1080`,
//     ],
//     positive: Math.floor(Math.random() * 5000),
//     negative: Math.floor(Math.random() * 1000),
//     is_window: Math.random() > 0.2,
//     is_mac: Math.random() > 0.7,
//     is_linux: Math.random() > 0.8,
//     average_playtime_2weeks: Math.floor(Math.random() * 1000),
//     average_playtime_forever: Math.floor(Math.random() * 20000),
//     peak_ccu: Math.floor(Math.random() * 10000),
//     like_count: Math.floor(Math.random() * 1000),
//     created_at: new Date().toISOString(),
//     updated_at: new Date().toISOString(),
//     deleted_at: null,
//     is_deleted: false,
//   };
// });

// /**
//  * 개발 및 테스트에 사용될 모의 사용자 데이터입니다.
//  * 새로운 User 인터페이스에 맞춰 업데이트되었습니다.
//  */
// export const mockUser: User = {
//   user_id: 1,
//   steam_id: 76561198000000001,
//   user_name: 'Gamer123',
//   avatarUrl: 'https://i.pravatar.cc/150?u=gamer123',
//   created_at: new Date().toISOString(),
//   updated_at: new Date().toISOString(),
// };
