import { Link } from 'react-router-dom';
import { Star, Calendar, User } from 'lucide-react';
import type { MyLikedReviewItem } from '@/features/profile/types';

interface MyLikedReviewCardProps {
  review: MyLikedReviewItem;
}

const MyLikedReviewCard = ({ review }: MyLikedReviewCardProps) => {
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

  // 내용을 100자로 제한
  const truncatedContent = review.content.length > 100
    ? `${review.content.slice(0, 100)}...`
    : review.content;

  return (
    <Link
      to={`/game/${review.gameId}`}
      className="block bg-surface p-4 rounded-lg border border-border hover:border-accent transition-colors"
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <h3 className="font-semibold text-primary text-lg">{review.gameName}</h3>
          <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
            <User className="w-3 h-3" />
            <span>{review.authorName}</span>
          </div>
        </div>
        {review.rating !== null && (
          <div className="flex items-center gap-1 text-yellow-400">
            <Star className="w-4 h-4" fill="currentColor" />
            <span className="text-sm font-semibold">{review.rating.toFixed(1)}</span>
          </div>
        )}
      </div>

      <p className="text-sm text-foreground mb-3 line-clamp-2">{truncatedContent}</p>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          <span>{formatDate(review.createdAt)}</span>
        </div>
        <span>{formatPlaytime(review.playtime)}</span>
      </div>
    </Link>
  );
};

export default MyLikedReviewCard;
