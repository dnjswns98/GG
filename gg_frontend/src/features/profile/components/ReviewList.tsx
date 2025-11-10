import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import ReviewItem from './ReviewItem';
import ReviewForm from './ReviewForm';
import { reviewApi, type GetReviewsParams } from '@/features/profile/api/reviewApi';
import type { ReviewListItem, ReviewRequest, MyReviewResponse } from '@/features/profile/types';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useLibrary } from '@/shared/contexts/LibraryContext';

interface ReviewListProps {
  gameId: number;
}

const ReviewList = ({ gameId }: ReviewListProps) => {
  const { isLoggedIn, user } = useAuth();
  const { isGameOwned } = useLibrary();

  const [reviews, setReviews] = useState<ReviewListItem[]>([]);
  const [myReview, setMyReview] = useState<MyReviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sort, setSort] = useState<'helpful' | 'rating' | 'playtime' | 'createdAt'>('helpful');

  // 💡 [삭제] showForm 상태는 이제 필요 없습니다. (항상 폼을 보여줄 것이기 때문)
  // const [showForm, setShowForm] = useState(false);
  const [editingReview, setEditingReview] = useState<ReviewListItem | null>(null);

  useEffect(() => {
    fetchReviews();
    if (isLoggedIn) {
      fetchMyReview();
    }
  }, [gameId, page, sort, isLoggedIn]);

  const fetchReviews = async () => {
    setLoading(true);
    setError(null);

    try {
      const params: GetReviewsParams = {
        page,
        size: 5,
        sort,
        order: 'desc',
      };

      const data = await reviewApi.getGameReviews(gameId, params);
      setReviews(data.content);
      setTotalPages(data.totalPages);
    } catch (err) {
      console.error('Failed to fetch reviews:', err);
      setError('리뷰를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMyReview = async () => {
    try {
      const data = await reviewApi.getMyReview(gameId);
      setMyReview(data);
    } catch (err: any) {
      if (err.response?.status !== 404) {
        console.error('Failed to fetch my review:', err);
      }
    }
  };

  const handleCreateReview = async (data: ReviewRequest) => {
    await reviewApi.createReview(gameId, data);
    // setShowForm(false); // 삭제됨
    await fetchMyReview();
    await fetchReviews();
  };

  const handleUpdateReview = async (data: ReviewRequest) => {
    if (!editingReview) return;
    await reviewApi.updateReview(gameId, editingReview.reviewId, data);
    setEditingReview(null);
    await fetchMyReview();
    await fetchReviews();
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!confirm('리뷰를 삭제하시겠습니까?')) return;

    try {
      await reviewApi.deleteReview(reviewId);
      setMyReview(null);
      await fetchReviews();
    } catch (err) {
      console.error('Failed to delete review:', err);
      alert('리뷰 삭제에 실패했습니다.');
    }
  };

  const handleToggleHelpful = async (reviewId: number, isHelpful: boolean) => {
    if (isHelpful) {
      await reviewApi.addHelpful(reviewId);
    } else {
      await reviewApi.removeHelpful(reviewId);
    }
  };

  const handleEdit = (review: ReviewListItem) => {
    setEditingReview(review);
    // setShowForm(false); // 삭제됨
  };

  const handleCancelEdit = () => {
    setEditingReview(null);
  };

  return (
    <div className="space-y-4">
      {/* 상단 헤더 (리뷰 제목 및 정렬) */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-bold text-primary">리뷰</h3>
        <div className="flex gap-2">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as any);
              setPage(0);
            }}
            className="px-3 py-1 bg-muted rounded text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="helpful">도움순</option>
            <option value="createdAt">최신순</option>
            <option value="rating">평점순</option>
            <option value="playtime">플레이타임순</option>
          </select>
        </div>
      </div>

      {/* ✨ [핵심 변경 구간] 내 리뷰 영역 (작성 폼 OR 내 리뷰 확인 OR 수정 폼) */}
      {isLoggedIn && (
        <div className="mb-6">
          {editingReview ? (
            // 1. 수정 중일 때
            <ReviewForm
              initialContent={editingReview.content}
              initialRating={editingReview.rating}
              onSubmit={handleUpdateReview}
              onCancel={handleCancelEdit}
              submitLabel="리뷰 수정"
              isEdit
            />
          ) : myReview ? (
            // 2. 이미 리뷰를 작성했을 때 (내 리뷰 보여주기)
            <div>
              <h4 className="text-sm font-semibold text-primary mb-2">내 리뷰</h4>
              <ReviewItem
                review={{
                  reviewId: myReview.reviewId,
                  authorId: user?.user_id || 0,
                  authorName: myReview.authorName,
                  gameId,
                  content: myReview.content,
                  rating: myReview.rating,
                  playtime: myReview.playtime,
                  helpfulCount: myReview.helpfulCount,
                  myHelpful: myReview.myHelpful,
                  createdAt: myReview.createdAt,
                }}
                onEdit={handleEdit}
                onDelete={handleDeleteReview}
                onToggleHelpful={handleToggleHelpful}
              />
            </div>
          ) : (
            // 3. 리뷰가 없을 때 (항상 작성 폼 노출, 보유 여부에 따라 disabled 처리)
            <ReviewForm
              onSubmit={handleCreateReview}
              disabled={!isGameOwned(gameId)}
              disabledMessage="이 게임을 보유해야 리뷰를 작성할 수 있습니다."
            />
          )}
        </div>
      )}

      {/* 에러 메시지 */}
      {error && (
        <div className="p-3 bg-red-500/20 text-red-500 rounded text-sm">{error}</div>
      )}

      {/* 로딩 상태 */}
      {loading && <p className="text-center text-muted-foreground">로딩 중...</p>}

      {/* 리뷰가 없을 때 안내 */}
      {!loading && reviews.length === 0 && (
        <p className="text-center text-muted-foreground py-8">
          아직 작성된 리뷰가 없습니다.
        </p>
      )}

      {/* 다른 사람들의 리뷰 목록 */}
      <div className="space-y-3">
        {reviews
          .filter((review) => review.reviewId !== myReview?.reviewId)
          .map((review) => (
            <ReviewItem
              key={review.reviewId}
              review={review}
              onToggleHelpful={handleToggleHelpful}
            />
          ))}
      </div>

      {/* 페이지네이션 */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-6">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(p => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {page + 1} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
};

export default ReviewList;