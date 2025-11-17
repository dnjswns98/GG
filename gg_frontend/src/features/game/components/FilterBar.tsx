import { useSearchParams } from 'react-router-dom';
import { Button } from '@/shared/components/ui/button';
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';

/**
 * 사용자가 게임 목록을 정렬할 수 있는 필터 바 컴포넌트입니다.
 */
const FilterBar = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * 정렬 옵션이 변경될 때 호출되는 핸들러입니다.
   * URL의 'sort' 검색 파라미터를 업데이트합니다.
   */
  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSort = e.target.value;
    const newParams = new URLSearchParams(searchParams);

    if (newSort) {
      newParams.set('sort', newSort);
    } else {
      newParams.delete('sort');
    }
    newParams.delete('page');

    setSearchParams(newParams);
  };

  const toggleOrder = () => {
    const newOrder = currentOrder === 'asc' ? 'desc' : 'asc';
    const newParams = new URLSearchParams(searchParams);
    newParams.set('order', newOrder);
    newParams.delete('page');
    setSearchParams(newParams);
  };

  const currentSort = searchParams.get('sort') || 'releaseDate';
  const currentOrder = searchParams.get('order') || 'desc';

  return (
    <div className="bg-surface p-4 rounded-lg my-8 flex flex-col sm:flex-row sm:items-center sm: gap-4 shadow-soft">
      <div className="flex items-center gap-2">
        <span className="text-muted text-sm shrink-0">정렬 기준</span>
        <select
          onChange={handleSortChange}
          value={currentSort}
          className="p-2 bg-background border border-lines rounded-md text-text-primary focus:outline-none focus:border-accent hover:border-accent transition-colors w-full sm:w-auto"
        >
          <option value="rating" className="bg-surface text-text-primary">평점순</option>
          <option value="price" className="bg-surface text-text-primary">가격순</option>
          <option value="releaseDate" className="bg-surface text-text-primary">출시일순</option>
          <option value="like" className="bg-surface text-text-primary">좋아요순</option>
          <option value="averagePlaytimeForever" className="bg-surface text-text-primary">플레이타임순</option>
        </select>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={toggleOrder}
        className="flex items-center gap-2 shrink-0"
      >
        {currentOrder === 'asc' ? (
          <>
            <ArrowUpWideNarrow className="w-4 h-4" />
            오름차순
          </>
        ) : (
          <>
            <ArrowDownWideNarrow className="w-4 h-4" />
            내림차순
          </>
        )}
      </Button>
    </div>
  );
};

export default FilterBar;
