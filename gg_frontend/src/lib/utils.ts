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
