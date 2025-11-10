import { useState } from 'react';
import { Star, AlertCircle } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import type { ReviewRequest } from '@/features/profile/types';

interface ReviewFormProps {
  initialContent?: string;
  initialRating?: number | null;
  onSubmit: (data: ReviewRequest) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  isEdit?: boolean;
  disabled?: boolean;
  disabledMessage?: string;
}

const ReviewForm = ({
  initialContent = '',
  initialRating = null,
  onSubmit,
  onCancel,
  submitLabel = '리뷰 작성',
  isEdit = false,
  // ✨ [중요] 여기 아래 두 줄이 빠져 있어서 에러가 났습니다. 추가해주세요!
  disabled = false,
  disabledMessage = '',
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
    <form onSubmit={handleSubmit} className={`bg-surface p-4 rounded-lg border border-border ${disabled ? 'opacity-60' : ''}`}>
      {disabled && disabledMessage && (
        <div className="flex items-center gap-2 p-3 mb-4 text-yellow-500 bg-yellow-500/10 rounded-md text-sm font-medium">
          <AlertCircle className="w-4 h-4" />
          {disabledMessage}
        </div>
      )}
      <div className="mb-4">
        <label className="block text-sm font-semibold text-primary mb-2">
          평점
        </label>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              disabled={disabled}
              onClick={() => setRating(rating === star ? null : star)}
              onMouseEnter={() => !disabled && setHoveredRating(star)}
              onMouseLeave={() => !disabled && setHoveredRating(null)}
              className={`p-1 transition-transform ${!disabled && 'hover:scale-110'} ${disabled ? 'cursor-not-allowed' : ''}`}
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
          placeholder={disabled ? disabledMessage : "게임에 대한 리뷰를 작성해주세요 (최소 10자)"}
          rows={5}
          disabled={loading || disabled}
          className={`w-full px-3 py-2 bg-muted rounded-md text-sm resize-none focus:outline-none focus:ring-2 focus:ring-accent ${disabled ? 'cursor-not-allowed text-muted-foreground' : ''}`}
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
          disabled={loading || !content.trim() || disabled}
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