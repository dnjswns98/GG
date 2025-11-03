import { useState } from 'react';
import { Star, ThumbsUp, Edit2, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import type { ReviewListItem } from '@/features/profile/types';
import { useAuth } from '@/shared/contexts/AuthContext';

interface ReviewItemProps {
  review: ReviewListItem;
  onEdit?: (review: ReviewListItem) => void;
  onDelete?: (reviewId: number) => void;
  onToggleHelpful?: (reviewId: number, isHelpful: boolean) => void;
}

const ReviewItem = ({ review, onEdit, onDelete, onToggleHelpful }: ReviewItemProps) => {
  const { user } = useAuth();
  const [isHelpful, setIsHelpful] = useState(review.myHelpful);
  const [helpfulCount, setHelpfulCount] = useState(review.helpfulCount);
  const [loading, setLoading] = useState(false);

  const isMyReview = user?.user_id === review.authorId;

  const handleHelpfulToggle = async () => {
    if (loading || !onToggleHelpful) return;

    setLoading(true);
    const newIsHelpful = !isHelpful;

    try {
      await onToggleHelpful(review.reviewId, newIsHelpful);
      setIsHelpful(newIsHelpful);
      setHelpfulCount(prev => newIsHelpful ? prev + 1 : prev - 1);
    } catch (error) {
      console.error('Failed to toggle helpful:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatPlaytime = (hours: number | null) => {
    if (hours === null) return '플레이타임 없음';
    if (hours < 1) return '1시간 미만';
    return `${hours.toFixed(1)}시간`;
  };

  return (
    <div className="bg-surface p-4 rounded-lg border border-border">
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold text-primary">{review.authorName}</span>
            {review.rating !== null && (
              <div className="flex items-center gap-1 text-yellow-400">
                <Star className="w-4 h-4" fill="currentColor" />
                <span className="text-sm font-semibold">{review.rating.toFixed(1)}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>{formatDate(review.createdAt)}</span>
            <span>{formatPlaytime(review.playtime)}</span>
          </div>
        </div>

        {isMyReview && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onEdit?.(review)}
              className="h-8 w-8 p-0"
            >
              <Edit2 className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onDelete?.(review.reviewId)}
              className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      <p className="text-sm text-foreground whitespace-pre-wrap mb-3">{review.content}</p>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={isHelpful ? 'default' : 'outline'}
          onClick={handleHelpfulToggle}
          disabled={loading || !user || isMyReview}
          className="h-8 text-xs"
        >
          <ThumbsUp className="w-3 h-3 mr-1" fill={isHelpful ? 'currentColor' : 'none'} />
          도움돼요 {helpfulCount}
        </Button>
      </div>
    </div>
  );
};

export default ReviewItem;
