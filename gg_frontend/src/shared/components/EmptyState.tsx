import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  /** 표시할 메시지 */
  message: string;
}

/**
 * 데이터가 없을 때 사용자에게 메시지를 표시하는 컴포넌트입니다.
 */
const EmptyState = ({ message }: EmptyStateProps) => {
  return (
    <div className="text-center py-10 px-4 bg-surface rounded-lg">
      <Inbox className="mx-auto h-12 w-12 text-muted" />
      <p className="mt-4 text-muted">{message}</p>
    </div>
  );
};

export default EmptyState;
