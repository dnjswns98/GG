import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Section from '@/shared/components/Section';
import { useAuth } from '@/shared/contexts/AuthContext';
import EmptyState from '@/shared/components/EmptyState';
import { userApi } from '@/features/profile/api/userApi';

/**
 * 사용자 계정 설정 페이지 컴포넌트입니다.
 * 로그인한 사용자의 정보를 표시합니다 (읽기 전용).
 */
const Settings = () => {
  const navigate = useNavigate();
  const { user: authUser, logout } = useAuth();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showAdultContent, setShowAdultContent] = useState(() => {
    const saved = localStorage.getItem('showAdultContent');
    return saved ? JSON.parse(saved) : true;
  });
  const [isLoadingFilter, setIsLoadingFilter] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      // API 인증 문제로 인해 임시로 localStorage 사용
      // TODO: 인증 문제 해결 후 API 사용
      // await userApi.updateAdultContentFilter({ enabled: showAdultContent });
      localStorage.setItem('showAdultContent', JSON.stringify(showAdultContent));
      
      setSaveMessage('설정이 저장되었습니다.');
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (error) {
      console.error('설정 저장 실패:', error);
      setSaveMessage('설정 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  // localStorage 값 변경 감지
  useEffect(() => {
    const handleStorageChange = () => {
      const saved = localStorage.getItem('showAdultContent');
      if (saved) {
        setShowAdultContent(JSON.parse(saved));
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await userApi.deleteAccount();
      logout();
      navigate('/');
    } catch (error) {
      console.error('계정 삭제 실패:', error);
      setDeleteError('계정 삭제 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
      setIsDeleting(false);
    }
  };

  if (!authUser) {
    return <EmptyState message="설정을 확인하려면 먼저 로그인해주세요." />;
  }

  return (
    <div className="max-w-3xl mx-auto py-12">
      <Section title="계정 설정">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-muted">사용자 이름</label>
            <input
              value={authUser.user_name}
              readOnly
              className="mt-1 block w-full rounded-md border border-lines bg-surface py-2 px-3 text-muted-foreground cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted">이메일</label>
            <input
              type="email"
              value=""
              placeholder="이메일 정보가 없습니다"
              readOnly
              className="mt-1 block w-full rounded-md border border-lines bg-surface py-2 px-3 text-muted-foreground cursor-not-allowed"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-muted">프로필 공개</label>
              <p className="text-muted text-sm">다른 사용자가 내가 좋아하고 추천하는 게임을 볼 수 있도록 허용합니다.</p>
            </div>
            <label className="inline-flex items-center gap-3">
              <input type="checkbox" checked={true} disabled className="cursor-not-allowed" />
              <span className="text-sm text-muted-foreground">공개</span>
            </label>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-muted">선정적 콘텐츠 필터</label>
              <p className="text-muted text-sm">성인 콘텐츠가 포함된 게임을 검색 결과에서 숨깁니다.</p>
            </div>
            <label className="inline-flex items-center gap-3">
              <input 
                type="checkbox" 
                checked={showAdultContent} 
                onChange={(e) => setShowAdultContent(e.target.checked)}
                disabled={isLoadingFilter}
                className={`${isLoadingFilter ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              />
              <span className="text-sm text-primary">
                {isLoadingFilter ? '로딩 중...' : (showAdultContent ? 'ON' : 'OFF')}
              </span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-muted">자기소개</label>
            <textarea
              value=""
              placeholder="자기소개 정보가 없습니다"
              readOnly
              className="mt-1 block w-full rounded-md border border-lines bg-surface py-2 px-3 text-muted-foreground cursor-not-allowed"
              rows={4}
            />
          </div>

          {saveMessage && (
            <div className={`p-3 rounded-md text-sm ${
              saveMessage.includes('오류') 
                ? 'bg-red-500/10 border border-red-500 text-red-500'
                : 'bg-green-500/10 border border-green-500 text-green-500'
            }`}>
              {saveMessage}
            </div>
          )}

          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => navigate(-1)} className="py-2 px-4 rounded-md border border-lines bg-background text-primary hover:bg-accent/5">
              돌아가기
            </button>
            <button 
              type="button" 
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="py-2 px-4 rounded-md bg-accent text-white hover:bg-accent/90 focus-ring disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? '저장 중...' : '설정 저장'}
            </button>
          </div>
        </div>
      </Section>

      <Section title="위험 영역">
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-medium text-red-500">계정 삭제</h3>
            <p className="text-sm text-muted-foreground mt-1">
              계정을 삭제하면 모든 데이터가 영구적으로 삭제됩니다. 이 작업은 되돌릴 수 없습니다.
            </p>
          </div>
          {deleteError && (
            <div className="p-3 bg-red-500/10 border border-red-500 rounded-md text-red-500 text-sm">
              {deleteError}
            </div>
          )}
          <div>
            <button
              type="button"
              onClick={() => setShowDeleteDialog(true)}
              className="py-2 px-4 rounded-md bg-red-500 text-white hover:bg-red-600 focus-ring"
            >
              계정 삭제
            </button>
          </div>
        </div>
      </Section>

      {showDeleteDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-lg shadow-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-xl font-semibold text-primary">계정 삭제 확인</h2>
            <p className="text-muted-foreground">
              정말로 계정을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowDeleteDialog(false)}
                disabled={isDeleting}
                className="py-2 px-4 rounded-md border border-lines bg-background text-primary hover:bg-accent/5"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeleting}
                className="py-2 px-4 rounded-md bg-red-500 text-white hover:bg-red-600 focus-ring disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeleting ? '삭제 중...' : '삭제'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
