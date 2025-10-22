import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

/**
 * 로그인 페이지 컴포넌트입니다.
 * 사용자에게 이메일과 비밀번호 입력을 요청합니다.
 */
const Login = () => {
  const { isLoggedIn, login, logout } = useAuth();
  const navigate = useNavigate();

  const handleTestLogin = () => {
    login();
    navigate('/');
  };

  const handleTestLogout = () => {
    logout();
    navigate('/login'); // Stay on login page or redirect as needed
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-surface p-8 rounded-xl shadow-strong">
        <h1 className="text-3xl font-bold text-center mb-2 text-primary">로그인</h1>
        <p className="text-muted-foreground text-center mb-8">계속하려면 로그인하세요.</p>
        <form className="space-y-6">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-primary mb-2">이메일</label>
            <input id="email" type="email" required className="w-full p-3 bg-background border border-lines rounded-md text-primary" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-primary mb-2">비밀번호</label>
            <input id="password" type="password" required className="w-full p-3 bg-background border border-lines rounded-md text-primary" />
          </div>
          <button
            type="submit"
            className="w-full p-3 bg-blue-500 text-white rounded-md font-semibold transition-transform transition-shadow transition-colors duration-200 ease-in-out hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-400/40 hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            로그인
          </button>
        </form>
        <p className="text-center text-muted-foreground mt-6">
          아직 회원이 아니세요? <Link to="/signup" className="text-accent hover:underline">회원가입</Link>
        </p>

        {/* Test Buttons */}
        <div className="mt-6 space-y-4">
          {!isLoggedIn ? (
            <button
              onClick={handleTestLogin}
              className="w-full p-3 bg-green-500 text-white rounded-md font-semibold hover:bg-green-600 transition-colors"
            >
              로그인 (테스트)
            </button>
          ) : (
            <button
              onClick={handleTestLogout}
              className="w-full p-3 bg-red-500 text-white rounded-md font-semibold hover:bg-red-600 transition-colors"
            >
              로그아웃 (테스트)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
