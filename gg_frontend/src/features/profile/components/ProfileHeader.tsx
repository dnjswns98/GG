import { User, UserSummary } from '@/features/profile/types';
import ImageWithFallback from '@/shared/components/ImageWithFallback';
import { Heart, Star, LogOut, MessageSquare, ThumbsUp, User as UserIcon, Settings } from 'lucide-react';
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
              <Settings className="w-5 h-5" />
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
