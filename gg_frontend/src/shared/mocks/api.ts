// import { mockGames, mockUser } from './data';
// import { Game, GetGamesParams } from '@/features/game/types';
// import type { User } from '@/features/profile/types';

// // 네트워크 지연을 시뮬레이션합니다.
// const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

// /**
//  * 필터링, 정렬, 페이지네이션을 적용하여 게임 목록을 가져오는 모의 API 함수입니다.
//  * @param params - 게임을 필터링하고 정렬하기 위한 파라미터
//  * @returns 필터링된 게임 목록
//  */
// export const getGames = async (params: GetGamesParams = {}): Promise<Game[]> => {
//   await delay(500);
//   const {
//     q,
//     sort,
//     order = 'desc',
//     genres,
//     minPrice,
//     maxPrice,
//     minRating,
//     page = 1,
//     limit = 10,
//   } = params;

//   let filteredGames = [...mockGames];

//   // 검색 쿼리
//   if (q) {
//     filteredGames = filteredGames.filter(game =>
//       game.game_name.toLowerCase().includes(q.toLowerCase()) ||
//       game.genres?.some(genre => genre.toLowerCase().includes(q.toLowerCase())) // genres는 이제 string[]
//     );
//   }

//   // 장르 필터
//   if (genres && genres.length > 0) {
//     filteredGames = filteredGames.filter((game) =>
//       genres.every((cat: string) => game.genres?.some((g) => g === cat))
//     );
//   }

//   // 가격 필터
//   if (minPrice !== undefined) {
//     filteredGames = filteredGames.filter(game => game.game_final_price >= minPrice); // 수정: gmae → game
//   }
//   if (maxPrice !== undefined) {
//      filteredGames = filteredGames.filter(game => game.game_final_price <= maxPrice); // 수정: gmae → game
//   }

//   // 평점 필터
//   if (minRating !== undefined) {
//     filteredGames = filteredGames.filter(game => game.rating && game.rating >= minRating);
//   }

//   // 정렬
//   if (sort) {
//     filteredGames.sort((a, b) => {
//       let valA: any, valB: any;
//       switch (sort) {
//         case 'rating':
//           valA = a.rating || 0;
//           valB = b.rating || 0;
//           break;
//         case 'price':
//           valA = a.game_final_price ?? Infinity; // 수정: gmae → game
//           valB = b.game_final_price ?? Infinity; // 수정: gmae → game
//           break;
//         case 'releaseDate':
//           valA = new Date(a.release_date || 0).getTime();
//           valB = new Date(b.release_date || 0).getTime();
//           break;
//         default: // 인기도 (현재는 평점으로 대체)
//           valA = a.rating || 0;
//           valB = b.rating || 0;
//           break;
//       }
//       return order === 'asc' ? valA - valB : valB - valA;
//     });
//   }

//   // 페이지네이션
//   const start = (page - 1) * limit;
//   const end = start + limit;
//   return filteredGames.slice(start, end);
// };


// /**
//  * ID로 특정 게임 정보를 가져오는 모의 API 함수입니다.
//  * @param id - 가져올 게임의 ID
//  * @returns 게임 정보 또는 undefined
//  */
// export const getGameById = async (id: number): Promise<Game | undefined> => {
//   await delay(500);
//   return mockGames.find(game => game.game_id === id);
// };

// /**
//  * 사용자 이름으로 사용자 정보를 가져오는 모의 API 함수입니다.
//  * @param username - 가져올 사용자의 이름
//  * @returns 사용자 정보 또는 undefined
//  */
// export const getUser = async (username: string): Promise<User | undefined> => {
//   await delay(300);
//   if (username === mockUser.user_name) {
//     return mockUser;
//   }
//   return undefined;
// };

// /**
//  * 특정 사용자의 라이브러리 게임 목록을 가져오는 모의 API 함수입니다.
//  * @param _username - 사용자 이름 (현재 사용되지 않음)
//  * @param params - 페이지네이션 파라미터
//  * @returns 라이브러리 게임 목록
//  */
// export const getUserOwnedGames = async (_username: string, params: GetGamesParams = {}): Promise<Game[]> => {
//   await delay(500);
//   // 데모용으로 모의 게임의 일부를 반환 (예: 짝수 ID 게임)
//   const userGames = mockGames.filter(g => g.game_id % 2 === 0);
//   const { page = 1, limit = 10 } = params;
//   const start = (page - 1) * limit;
//   const end = start + limit;
//   return userGames.slice(start, end);
// };

// /**
//  * 특정 사용자가 '위시리스트'에 담은 게임 목록을 가져오는 모의 API 함수입니다.
//  * @param _username - 사용자 이름 (현재 사용되지 않음)
//  * @param params - 페이지네이션 파라미터
//  * @returns '위시리스트'에 담은 게임 목록
//  */
// export const getUserWishlist = async (_username: string, params: GetGamesParams = {}): Promise<Game[]> => {
//   await delay(500);
//   // 데모용으로 모의 게임의 일부를 반환 (예: 홀수 ID 게임)
//   const userGames = mockGames.filter(g => g.game_id % 2 !== 0);
//   const { page = 1, limit = 10 } = params;
//   const start = (page - 1) * limit;
//   const end = start + limit;
//   return userGames.slice(start, end);
// };

// /**
//  * 사용자 정보를 업데이트하는 모의 API 함수입니다.
//  * @param username - 업데이트할 사용자 이름
//  * @param patch - 업데이트할 사용자 정보
//  * @returns 업데이트된 사용자 정보 또는 undefined
//  */
// export const updateUser = async (username: string, patch: Partial<User>): Promise<User | undefined> => {
//   await delay(300);
//   if (username !== mockUser.user_name) return undefined;
//   // 실행 중인 세션의 mockUser에 변경 사항을 병합합니다.
//   Object.assign(mockUser, patch);
//   return mockUser;
// };
