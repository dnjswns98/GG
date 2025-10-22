import { Link } from 'react-router-dom';

/**
 * 로그인 페이지 컴포넌트입니다.
 * 사용자에게 이메일과 비밀번호 입력을 요청합니다.
 */
const Login = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-surface p-8 rounded-xl shadow-strong">
        <h1 className="text-3xl font-bold text-center mb-2 text-primary">로그인</h1>
        <p className="text-muted text-center mb-8">계속하려면 로그인하세요.</p>
        <form className="space-y-6">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-primary mb-2">이메일</label>
            <input id="email" type="email" required className="w-full p-3 bg-background border border-lines rounded-md text-primary" />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-primary mb-2">비밀번호</label>
            <input id="password" type="password" required className="w-full p-3 bg-background border border-lines rounded-md text-primary" />
          </div>
          <button type="submit" className="w-full p-3 bg-accent text-white rounded-md font-semibold hover:bg-accent-hover transition-colors">
            로그인
          </button>
        </form>
        <p className="text-center text-muted mt-6">
          아직 회원이 아니세요? <Link to="/signup" className="text-accent hover:underline">회원가입</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
