import { Link } from 'react-router-dom';

/**
 * 회원가입 페이지 컴포넌트입니다.
 * 사용자에게 사용자 이름, 이메일, 비밀번호 입력을 요청합니다.
 */
const Signup = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-surface p-8 rounded-xl shadow-strong">
        <h1 className="text-3xl font-bold text-center mb-2 text-primary">회원 가입</h1>
        <p className="text-muted-foreground text-center mb-8">게임을 발견하고 즐기세요.</p>
        <form className="space-y-4">
           <div>
            <label htmlFor="username" className="block text-sm font-medium text-primary mb-2">사용자 이름</label>
            <input id="username" type="text" required className="w-full p-3 bg-background border border-lines rounded-md text-primary" />
          </div>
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
            className="w-full p-3 bg-blue-600 text-white rounded-md font-semibold transition-transform transition-shadow transition-colors duration-200 ease-in-out hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-700/40 hover:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            회원가입
          </button>
        </form>
        <p className="text-center text-muted-foreground mt-6">
          이미 회원이신가요? <Link to="/login" className="text-accent hover:underline">로그인</Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;
