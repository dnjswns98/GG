import { useSearchParams } from 'react-router-dom';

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
    setSearchParams(newParams);
  };
  
  return (
    <div className="bg-surface p-4 rounded-lg my-8 flex items-center justify-between shadow-soft">
      <div>
        <span className="text-muted text-sm">정렬 기준:</span>
        <select
          onChange={handleSortChange}
          value={searchParams.get('sort') || ''}
          className="ml-2 p-2 bg-background border border-lines rounded-md text-text-primary focus:outline-none focus:border-accent hover:border-accent transition-colors"
        >
          <option value="popularity" className="bg-surface text-text-primary">인기순</option>
          <option value="rating" className="bg-surface text-text-primary">평점순</option>
          <option value="price" className="bg-surface text-text-primary">가격순</option>
          <option value="releaseDate" className="bg-surface text-text-primary">출시일순</option>
        </select>
      </div>
      {/* 여기에 다른 필터를 추가할 수 있습니다. */}
    </div>
  );
};

export default FilterBar;
