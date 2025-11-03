import { useState } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import type { ReviewRequest } from '@/features/profile/types';

interface ReviewFormProps {
  initialContent?: string;
  initialRating?: number | null;
  onSubmit: (data: ReviewRequest) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  isEdit?: boolean;
}

const ReviewForm = ({
  initialContent = '',
  initialRating = null,
  onSubmit,
  onCancel,
  submitLabel = '리뷰 작성',
  isEdit = false,
}: ReviewFormProps) => {
  const [content, setContent] = useState(initialContent);
  const [rating, setRating] = useState<number | null>(initialRating);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!content.trim()) {
      setError('리뷰 내용을 입력해주세요.');
      return;
    }

    if (content.trim().length < 10) {
      setError('리뷰 내용은 최소 10자 이상이어야 합니다.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data: ReviewRequest = {
        content: content.trim(),
        ...(rating !== null && { rating }),
      };

      await onSubmit(data);

      // 성공 시 폼 초기화 (편집 모드가 아닐 때만)
      if (!isEdit) {
        setContent('');
        setRating(null);
      }
    } catch (err: any) {
      console.error('Failed to submit review:', err);
      setError(err.response?.data?.message || '리뷰 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const displayRating = hoveredRating !== null ? hoveredRating : rating;

  return (
    <form onSubmit={handleSubmit} className="bg-surface p-4 rounded-lg border border-border">
      <div className="mb-4">
        <label className="block text-sm font-semibold text-primary mb-2">
          평점 (선택사항)
        </label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(rating === star ? null : star)}
              onMouseEnter={() => setHoveredRating(star)}
              onMouseLeave={() => setHoveredRating(null)}
              className="p-1 transition-transform hover:scale-110"
            >
              <Star
                className={`w-6 h-6 ${
                  displayRating && star <= displayRating
                    ? 'text-yellow-400 fill-yellow-400'
                    : 'text-gray-400'
                }`}
              />
            </button>
          ))}
          {rating !== null && (
            <span className="ml-2 text-sm text-muted-foreground self-center">
              {rating}.0
            </span>
          )}
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-semibold text-primary mb-2">
          리뷰 내용 *
        </label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="게임에 대한 리뷰를 작성해주세요 (최소 10자)"
          rows={5}
          className="w-full px-3 py-2 bg-muted rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-accent resize-none"
          disabled={loading}
        />
        <div className="text-xs text-muted-foreground mt-1">
          {content.length}자
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-500/20 text-red-500 rounded text-sm">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={loading || !content.trim()}
          className="flex-1"
        >
          {loading ? '저장 중...' : submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
          >
            취소
          </Button>
        )}
      </div>
    </form>
  );
};

export default ReviewForm;
