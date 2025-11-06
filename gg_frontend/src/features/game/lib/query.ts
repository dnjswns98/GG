import { useSearchParams } from "react-router-dom";
import { GameFilters } from "@/features/game/types";

/**
 * 필터 객체를 URL 쿼리 문자열로 변환합니다.
 * @param filters - 변환할 게임 필터 객체
 * @returns URL 쿼리 문자열
 */
export const filtersToQueryString = (filters: GameFilters): string => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    // 값이 유효한 경우에만 파라미터에 추가합니다.
    if (value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length > 0)) {
      if (Array.isArray(value)) {
        // 배열인 경우, 각 값을 같은 키로 추가합니다.
        value.forEach(v => params.append(key, v));
      } else {
        // 배열이 아닌 경우, 값을 설정합니다.
        params.set(key, String(value));
      }
    }
  });
  return params.toString();
};

/**
 * URL 쿼리 문자열을 필터 객체로 변환합니다.
 * @param queryString - 변환할 URL 쿼리 문자열
 * @returns 게임 필터 객체
 */
export const queryStringToFilters = (queryString: string): GameFilters => {
  const params = new URLSearchParams(queryString);
  const filters: GameFilters = {};

  if (params.has('q')) filters.q = params.get('q')!;
  if (params.has('sort')) filters.sort = params.get('sort') as GameFilters['sort'];
  if (params.has('order')) filters.order = params.get('order') as GameFilters['order'];

  // Attribute filters (backend parameter names)
  if (params.has('genres')) filters.genres = params.getAll('genres').map(Number);
  if (params.has('tags')) filters.tags = params.getAll('tags').map(Number);
  if (params.has('categories')) filters.categories = params.getAll('categories').map(Number);

  // 플랫폼 및 언어 필터 처리
  if (params.has('platforms')) {
    filters.platforms = params.getAll('platforms') as ('windows' | 'mac' | 'linux')[];
  }
  if (params.has('languages')) {
    filters.languages = params.getAll('languages') as ('ko' | 'en' | 'ja' | 'zh-cn' | 'zh-tw')[];
  }

  // Price filters (backend parameter names)
  if (params.has('minPrice')) filters.minPrice = Number(params.get('minPrice'));
  if (params.has('maxPrice')) filters.maxPrice = Number(params.get('maxPrice'));

  // Rating filter (backend parameter name)
  if (params.has('minRating')) filters.minRating = Number(params.get('minRating'));

  // Discount filter
  if (params.has('discountFrom')) filters.discountFrom = Number(params.get('discountFrom'));

  // Release date filters (backend parameter names)
  if (params.has('releasedFrom')) filters.releasedFrom = params.get('releasedFrom')!;
  if (params.has('releasedTo')) filters.releasedTo = params.get('releasedTo')!;

  return filters;
};

/**
 * URL 쿼리 파라미터를 필터 상태로 관리하는 커스텀 훅입니다.
 * @returns 현재 필터 객체와 필터를 업데이트하는 함수
 */
export const useQueryParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // 현재 쿼리 문자열을 필터 객체로 변환합니다.
  const filters = queryStringToFilters(searchParams.toString());

  /**
   * 새로운 필터 객체를 받아 URL 쿼리 파라미터를 업데이트합니다.
   * @param newFilters - 적용할 새로운 필터 객체
   */
  const setFilters = (newFilters: GameFilters) => {
    setSearchParams(filtersToQueryString(newFilters));
  };

  return { filters, setFilters };
};
