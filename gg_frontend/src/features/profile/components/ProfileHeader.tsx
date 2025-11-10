import { User, UserSummary } from '@/features/profile/types';
import ImageWithFallback from '@/shared/components/ImageWithFallback';
import { Heart, Star, LogOut, MessageSquare, ThumbsUp, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/shared/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface ProfileHeaderProps {
  /** 표시할 사용자 정보 */
  user: User;
  wishlistCount: number;
  libraryCount: number;
  userSummary?: UserSummary;
}

/**
 * 사용자 프로필 페이지의 헤더 컴포넌트입니다.
 * 사용자 아바타, 이름, '위시리스트' 수를 표시합니다.
 */
const ProfileHeader = ({ user, wishlistCount, libraryCount, userSummary }: ProfileHeaderProps) => {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/'); // Redirect to main page after logout
  };

  return (
    <div className="bg-surface p-8 rounded-xl shadow-soft flex flex-col md:flex-row items-center gap-8">
      {user.avatarUrl ? (
        <ImageWithFallback
          src={user.avatarUrl}
          alt={`${user.user_name}의 아바타`}
          className="w-32 h-32 rounded-md object-cover border-4 border-accent"
        />
      ) : (
        <div className="w-32 h-32 rounded-md bg-muted border-4 border-accent flex items-center justify-center">
          <UserIcon className="w-16 h-16 text-muted-foreground" />
        </div>
      )}
      <div className="flex-1 text-center md:text-left">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-bold">{user.user_name}</h1>
            <div className="flex items-center justify-center md:justify-start gap-6 mt-4 text-muted-foreground">
              <div className="flex items-center gap-2">
                <Heart className="w-5 h-5" />
                <span><strong>{wishlistCount}</strong> 위시리스트</span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5" />
                <span><strong>{libraryCount}</strong> 보유 게임 </span>
              </div>
              {userSummary && (
                <>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" />
                    <span><strong>{userSummary.reviewCount}</strong> 리뷰</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ThumbsUp className="w-5 h-5" />
                    <span><strong>{userSummary.totalHelpfulCount}</strong> 도움돼요</span>
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="mt-2 md:mt-0 flex gap-2">
            <a
              href="/settings"
              className="inline-flex items-center gap-2 py-2 px-3 rounded-md border border-lines bg-background text-primary hover:bg-accent/10 focus-ring"
              aria-label="설정 열기"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09c.67 0 1.23-.4 1.51-1a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06c.45.45 1.08.6 1.66.36.5-.2 1.05-.32 1.62-.32H12c.57 0 1.12.11 1.62.32.58.24 1.21.09 1.66-.36l.06-.06a2 2 0 012.83 2.83l-.06.06c-.45.45-.6 1.08-.36 1.66.2.5.32 1.05.32 1.62V12c0 .57-.11 1.12-.32 1.62-.24.58-.09 1.21.36 1.66z" />
              </svg>
              <span className="hidden sm:inline">설정</span>
            </a>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 py-2 px-3 rounded-md border border-lines bg-background text-primary hover:bg-red-500/10 focus-ring"
              aria-label="로그아웃"
            >
              <LogOut className="w-5 h-5" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileHeader;
