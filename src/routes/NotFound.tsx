import { Link } from 'react-router-dom';

/**
 * 404 페이지를 찾을 수 없음 컴포넌트입니다.
 * 사용자가 존재하지 않는 경로로 이동했을 때 표시됩니다.
 */
const NotFound = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background text-center p-4">
      <h1 className="text-6xl font-bold text-accent">404</h1>
      <p className="text-2xl mt-4 text-primary">페이지를 찾을 수 없습니다.</p>
      <p className="text-muted mt-2">죄송합니다, 찾고 있는 페이지가 존재하지 않습니다.</p>
      <Link to="/" className="mt-8 px-6 py-3 bg-accent text-white rounded-md font-semibold hover:bg-accent-hover transition-colors">
        홈페이지로 이동
      </Link>
    </div>
  );
};
export default NotFound;
