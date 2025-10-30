import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Section from '@/shared/components/Section';
import { getUser, updateUser } from '@/shared/mocks/api';
import type { User } from '@/features/profile/types';

/**
 * 사용자 계정 설정 페이지 컴포넌트입니다.
 * 사용자 이름, 이메일, 프로필 공개 여부, 자기소개를 수정할 수 있습니다.
 */
const Settings = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    /**
     * 컴포넌트가 마운트될 때 현재 사용자 정보를 가져옵니다.
     */
    const fetch = async () => {
      setLoading(true);
      // 데모용으로 현재 사용자를 'Gamer123'으로 가정합니다.
      const user = await getUser('Gamer123');
      if (user) {
        setUsername(user.user_name || '');
        setEmail((user as any).email || 'gamer@example.com');
        setIsPublic((user as any).isPublic ?? true);
        setBio((user as any).bio || '');
      }
      setLoading(false);
    };
    fetch();
  }, []);

  /**
   * 폼 제출 시 호출되며, 변경된 사용자 정보를 저장합니다.
   */
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    // 모의 업데이트
    await updateUser('Gamer123', { user_name: username } as Partial<User>);
    setSaving(false);
    navigate(`/profile/${encodeURIComponent(username)}`);
  };

  if (loading) {
    return <div className="text-center py-20">설정 로딩 중...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto py-12">
      <Section title="계정 설정">
        <form onSubmit={handleSave} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-muted">사용자 이름</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 block w-full rounded-md border border-lines bg-background py-2 px-3 focus-ring"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-muted">이메일</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-md border border-lines bg-background py-2 px-3 focus-ring"
              required
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-muted">프로필 공개</label>
              <p className="text-muted text-sm">다른 사용자가 내가 좋아하고 추천하는 게임을 볼 수 있도록 허용합니다.</p>
            </div>
            <label className="inline-flex items-center gap-3">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              <span className="text-sm">공개</span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-muted">자기소개</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1 block w-full rounded-md border border-lines bg-background py-2 px-3 focus-ring"
              rows={4}
            />
          </div>

          <div className="flex gap-3 justify-end">
            <button type="button" onClick={() => navigate(-1)} className="py-2 px-4 rounded-md border border-lines bg-background text-primary hover:bg-accent/5">
              취소
            </button>
            <button type="submit" disabled={saving} className="py-2 px-4 rounded-md bg-accent text-onAccent hover:opacity-95 focus-ring">
              {saving ? '저장 중...' : '변경사항 저장'}
            </button>
          </div>
        </form>
      </Section>
    </div>
  );
};

export default Settings;
