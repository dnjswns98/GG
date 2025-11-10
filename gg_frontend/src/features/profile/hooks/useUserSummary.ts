import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/shared/contexts/AuthContext';
import { userApi } from '@/features/profile/api/userApi';
import type { UserSummary } from '@/features/profile/types';

export const USER_SUMMARY_QUERY_KEY = ['user', 'summary'] as const;

export const useUserSummary = () => {
  const { isLoggedIn } = useAuth();

  return useQuery<UserSummary>({
    queryKey: USER_SUMMARY_QUERY_KEY,
    queryFn: userApi.getUserSummary,
    enabled: isLoggedIn,
    staleTime: 300000,
  });
};

