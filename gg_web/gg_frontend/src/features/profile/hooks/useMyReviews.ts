import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/contexts/AuthContext';
import { reviewApi } from '@/features/profile/api/reviewApi';
import type { PageResponse } from '@/shared/types';
import type { MyReviewListItem } from '@/features/profile/types';

export const myReviewsKey = (page: number, size: number) => ['reviews', 'me', page, size] as const;

export const useMyReviews = (page: number, size: number = 5) => {
  const { isLoggedIn } = useAuth();

  return useQuery<PageResponse<MyReviewListItem>>({
    queryKey: myReviewsKey(page, size),
    queryFn: () => reviewApi.getMyReviews(page, size),
    enabled: isLoggedIn,
    staleTime: 300000,
  });
};

