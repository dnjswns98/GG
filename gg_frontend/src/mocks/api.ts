import { mockGames, mockUser } from './data';
import { Game, User, GetGamesParams } from '../types';

// 네트워크 지연을 시뮬레이션합니다.
const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

/**
 * 필터링, 정렬, 페이지네이션을 적용하여 게임 목록을 가져오는 모의 API 함수입니다.
 * @param params - 게임을 필터링하고 정렬하기 위한 파라미터
 * @returns 필터링된 게임 목록
 */
export const getGames = async (params: GetGamesParams = {}): Promise<Game[]> => {
  await delay(500);
  const { q, sort, order = 'desc', category, priceMin, priceMax, ratingMin, page = 1, limit = 10 } = params;

  let filteredGames = [...mockGames];

  // 검색 쿼리
  if (q) {
    filteredGames = filteredGames.filter(game => 
      game.title.toLowerCase().includes(q.toLowerCase()) ||
      game.genres.some(genre => genre.toLowerCase().includes(q.toLowerCase()))
    );
  }

  // 카테고리 필터
  if (category && category.length > 0) {
    filteredGames = filteredGames.filter(game => 
      category.every(cat => game.genres.includes(cat))
    );
  }

  // 가격 필터
  if (priceMin !== undefined) {
    filteredGames = filteredGames.filter(game => game.price != null && game.price >= priceMin);
  }
  if (priceMax !== undefined) {
     filteredGames = filteredGames.filter(game => game.price != null && game.price <= priceMax);
  }

  // 평점 필터
  if (ratingMin) {
    filteredGames = filteredGames.filter(game => game.rating && game.rating >= ratingMin);
  }

  // 정렬
  if (sort) {
    filteredGames.sort((a, b) => {
      let valA: any, valB: any;
      switch (sort) {
        case 'rating':
          valA = a.rating || 0;
          valB = b.rating || 0;
          break;
        case 'price':
          valA = a.price ?? Infinity;
          valB = b.price ?? Infinity;
          break;
        case 'releaseDate':
          valA = new Date(a.releaseDate || 0).getTime();
          valB = new Date(b.releaseDate || 0).getTime();
          break;
        default: // 인기도 (현재는 평점으로 대체)
          valA = a.rating || 0;
          valB = b.rating || 0;
          break;
      }
      return order === 'asc' ? valA - valB : valB - valA;
    });
  }

  // 페이지네이션
  const start = (page - 1) * limit;
  const end = start + limit;
  return filteredGames.slice(start, end);
};


/**
 * ID로 특정 게임 정보를 가져오는 모의 API 함수입니다.
 * @param id - 가져올 게임의 ID
 * @returns 게임 정보 또는 undefined
 */
export const getGameById = async (id: string): Promise<Game | undefined> => {
  await delay(500);
  return mockGames.find(game => game.id === id);
};

/**
 * 사용자 이름으로 사용자 정보를 가져오는 모의 API 함수입니다.
 * 데모 지속성을 위해 localStorage에서 값을 가져올 수 있습니다.
 * @param username - 가져올 사용자의 이름
 * @returns 사용자 정보 또는 undefined
 */
export const getUser = async (username: string): Promise<User | undefined> => {
  await delay(300);
  if (username === mockUser.username) {
    // 데모 지속성을 위해 localStorage에서 재정의 허용
    try {
      const stored = localStorage.getItem('mockUser');
      if (stored) {
        return { ...mockUser, ...JSON.parse(stored) } as User;
      }
    } catch (e) {
      // 무시
    }
    return mockUser;
  }
  return undefined;
};

/**
 * 특정 사용자가 '위시리스트'에 담은 게임 목록을 가져오는 모의 API 함수입니다.
 * @param _username - 사용자 이름 (현재 사용되지 않음)
 * @param params - 페이지네이션 파라미터
 * @returns '위시리스트'에 담은 게임 목록
 */
export const getUserWishlist = async (_username: string, params: GetGamesParams = {}): Promise<Game[]> => {
  await delay(500);
  // 데모용으로 모의 게임의 일부를 반환하되, 페이지네이션을 적용합니다.
  const { page = 1, limit = 10 } = params;
  const start = (page - 1) * limit;
  const end = start + limit;
  return mockGames.slice(start, end);
};



/**
 * 사용자 정보를 업데이트하는 모의 API 함수입니다.
 * 데모 지속성을 위해 일부 필드를 localStorage에 저장합니다.
 * @param username - 업데이트할 사용자 이름
 * @param patch - 업데이트할 사용자 정보
 * @returns 업데이트된 사용자 정보 또는 undefined
 */
export const updateUser = async (username: string, patch: Partial<User & { email?: string; bio?: string; isPublic?: boolean }>): Promise<User | undefined> => {
  await delay(300);
  if (username !== mockUser.username) return undefined;
  // 실행 중인 세션의 mockUser에 변경 사항을 병합합니다.
  Object.assign(mockUser, patch as any);
  // 데모 지속성을 위해 타입에 없는 필드를 localStorage에 저장합니다.
  try {
    const toStore: any = {};
    if ((patch as any).email !== undefined) toStore.email = (patch as any).email;
    if ((patch as any).bio !== undefined) toStore.bio = (patch as any).bio;
    if ((patch as any).isPublic !== undefined) toStore.isPublic = (patch as any).isPublic;
    if (Object.keys(toStore).length > 0) {
      localStorage.setItem('mockUser', JSON.stringify({ ...(JSON.parse(localStorage.getItem('mockUser') || '{}')), ...toStore }));
    }
  } catch (e) {
    // 무시
  }
  return mockUser as User;
};
