/**
 * React.Suspense의 fallback으로 사용되는 로딩 컴포넌트입니다.
 * 화면 중앙에 "로딩 중..." 메시지를 표시합니다.
 */
const SuspenseFallback = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-primary text-lg">로딩 중...</div>
    </div>
  );
};

export default SuspenseFallback;
