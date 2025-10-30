import { useNavigate } from 'react-router-dom';
import Section from '@/shared/components/Section';
import { useAuth } from '@/shared/contexts/AuthContext';
import EmptyState from '@/shared/components/EmptyState';

/**
 * 사용자 계정 설정 페이지 컴포넌트입니다.
 * 로그인한 사용자의 정보를 표시합니다 (읽기 전용).
 */
const Settings = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();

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

          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => navigate(-1)} className="py-2 px-4 rounded-md border border-lines bg-background text-primary hover:bg-accent/5">
              돌아가기
            </button>
          </div>
        </div>
      </Section>
    </div>
  );
};

export default Settings;
