import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * @param price - 원화 단위 가격
 * @returns 포맷된 원화 문자열 (예: "3,400원")
 */
export function formatKRW(price: number): string {
  if (!price || price === 0) return '무료';

  // 천단위 구분자 추가
  const formattedPrice = price.toLocaleString('ko-KR');

  return `${formattedPrice}원`;
}

export const getSafeList = <T>(data: unknown): T[] => {
  if (Array.isArray(data)) {
    // 1. data가 [...] (배열)인 경우
    return data;
  }
  if (data && typeof data === 'object') {
    if (Array.isArray((data as any).items)) {
      // 2. data가 { items: [...] } (객체)인 경우
      return (data as any).items;
    }
    if (Array.isArray((data as any).content)) {
      // 3. data가 { content: [...] } (객체)인 경우
      return (data as any).content;
    }
  }
  // 4. data가 undefined, null이거나 배열을 포함하지 않는 경우
  return [];
};