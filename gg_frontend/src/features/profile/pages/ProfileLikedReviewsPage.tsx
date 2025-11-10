import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import EmptyState from '@/shared/components/EmptyState';
import { useAuth } from '@/shared/contexts/AuthContext';
import { reviewApi } from '@/features/profile/api/reviewApi';
import MyLikedReviewCard from '@/features/profile/components/MyLikedReviewCard';
import type { MyLikedReviewItem } from '@/features/profile/types';

/**
 * 사용자가 도움돼요를 누른 모든 리뷰를 표시하는 페이지 컴포넌트입니다.
 */
const ProfileLikedReviews = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<MyLikedReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);

  useEffect(() => {
    const fetchReviews = async () => {
      if (!user) {
        setIsAuthChecked(true);
        setLoading(false);
        return;
      }

      setIsAuthChecked(true);

      if (username && username !== user.user_name) {
        setError('다른 사용자의 도움돼요 리뷰는 조회할 수 없습니다.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await reviewApi.getMyHelpfulReviews(0, 100);
        setReviews(response.content || []);
      } catch (err) {
        console.error(err);
        setError('도움돼요 리뷰를 불러오는 중 문제가 발생했습니다.');
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, [user, username]);

  if (!isAuthChecked) {
    return <div className="text-muted-foreground">로딩 중...</div>;
  }

  if (!user) {
    return <EmptyState message="도움돼요 리뷰를 확인하려면 로그인해주세요." />;
  }

  if (error) {
    return <EmptyState message={error} />;
  }

  if (loading && reviews.length === 0) {
    return <div className="text-muted-foreground">리뷰를 불러오는 중...</div>;
  }

  const displayName = user?.user_name ?? username ?? '사용자';

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8">{displayName}님이 도움돼요를 누른 리뷰</h1>
      {reviews.length > 0 ? (
        <div className="space-y-3">
          {reviews.map((review) => (
            <MyLikedReviewCard key={review.reviewId} review={review} />
          ))}
        </div>
      ) : (
        <EmptyState message="아직 도움돼요를 누른 리뷰가 없습니다." />
      )}
    </div>
  );
};

export default ProfileLikedReviews;
