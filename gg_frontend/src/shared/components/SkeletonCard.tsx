/**
 * 데이터가 로딩되는 동안 표시되는 스켈레톤 카드 컴포넌트입니다.
 * GameCard의 레이아웃과 유사한 형태를 가집니다.
 */
const SkeletonCard = () => {
  return (
    <div className="bg-card rounded-lg overflow-hidden shadow-soft animate-pulse">
      <div className="aspect-[16/9] bg-gray-300 dark:bg-gray-700"></div>
      <div className="p-4 space-y-3">
        <div className="h-6 bg-gray-300 dark:bg-gray-700 rounded w-3/4"></div>
        <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-1/2"></div>
        <div className="flex justify-between items-center pt-2">
          <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="h-4 bg-gray-300 dark:bg-gray-700 rounded w-1/4"></div>
        </div>
      </div>
    </div>
  );
};

export default SkeletonCard;
