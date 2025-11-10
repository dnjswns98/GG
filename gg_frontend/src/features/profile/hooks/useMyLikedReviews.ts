import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/contexts/AuthContext';
import { reviewApi } from '@/features/profile/api/reviewApi';
import type { PageResponse } from '@/shared/types';
import type { MyLikedReviewItem } from '@/features/profile/types';

export const myLikedReviewsKey = (page: number, size: number) => ['reviews', 'help', 'me', page, size] as const;

export const useMyLikedReviews = (page: number, size: number = 5) => {
  const { isLoggedIn } = useAuth();

  return useQuery<PageResponse<MyLikedReviewItem>>({
    queryKey: myLikedReviewsKey(page, size),
    queryFn: () => reviewApi.getMyHelpfulReviews(page, size),
    enabled: isLoggedIn,
    staleTime: 300000,
  });
};

