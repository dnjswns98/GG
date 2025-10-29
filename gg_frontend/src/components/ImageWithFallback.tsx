import { useState, useEffect, ImgHTMLAttributes } from 'react';

// 이미지를 로드할 수 없을 때 표시할 기본 플레이스홀더 이미지입니다.
const PLACEHOLDER_IMG = `data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Crect width='16' height='9' style='fill:%23333'/%3E%3C/svg%3E`;

interface ImageWithFallbackProps extends ImgHTMLAttributes<HTMLImageElement> {
  /** 이미지 소스 URL */
  src: string;
  /** 이미지 대체 텍스트 */
  alt: string;
}

/**
 * 이미지 로딩에 실패했을 때 대체 이미지를 보여주는 컴포넌트입니다.
 */
const ImageWithFallback = ({ src, alt, ...props }: ImageWithFallbackProps) => {
  const [imgSrc, setImgSrc] = useState(src || PLACEHOLDER_IMG);

  // src prop이 변경될 때마다 imgSrc 업데이트 (점진적 로딩 지원)
  useEffect(() => {
    if (src) {
      setImgSrc(src);
    }
  }, [src]);

  /**
   * 이미지 로딩 오류 시 호출되는 핸들러입니다.
   * 이미지 소스를 플레이스홀더로 변경합니다.
   */
  const handleError = () => {
    setImgSrc(PLACEHOLDER_IMG);
  };

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading="lazy"
      onError={handleError}
      {...props}
    />
  );
};

export default ImageWithFallback;
