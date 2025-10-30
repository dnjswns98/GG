import { Link } from 'react-router-dom';

interface SectionProps {
  /** 섹션 제목 */
  title: string;
  /** 섹션에 표시될 자식 요소 */
  children: React.ReactNode;
  /** '더보기' 링크 URL (선택 사항) */
  seeMoreLink?: string;
}

/**
 * 제목, 콘텐츠, 선택적인 '더보기' 링크를 포함하는 일반적인 섹션 컴포넌트입니다.
 */
const Section = ({ title, children, seeMoreLink }: SectionProps) => {
  return (
    <section className="mb-12">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
        {seeMoreLink && (
          <Link to={seeMoreLink} className="text-accent hover:underline">
            더보기
          </Link>
        )}
      </div>
      {children}
    </section>
  );
};

export default Section;
