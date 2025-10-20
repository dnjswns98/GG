# 게임 추천 플랫폼

비디오 게임을 발견하고, 추적하며, 추천받을 수 있는 현대적이고 반응형인 웹 애플리케이션입니다. React, Vite, TypeScript, Tailwind CSS를 사용한 견고한 프론트엔드 아키텍처로 구축되었습니다.

![게임 추천 플랫폼 스크린샷](https://i.imgur.com/example.png) <!-- 실제 스크린샷으로 교체해주세요 -->

## ✨ 주요 기능

- **동적 게임 탐색**: 인기 게임, 신규 게임, 추천 게임을 둘러볼 수 있습니다.
- **고급 검색 및 필터링**: 강력한 정렬 및 필터링 기능을 갖춘 전체 텍스트 검색을 지원합니다.
- **URL 기반 상태 관리**: 필터, 정렬, 페이지네이션 상태가 URL과 동기화되어, 페이지를 공유하거나 딥링크로 직접 접근할 수 있습니다.
- **상세 게임 페이지**: 게임 설명, 스크린샷, 평점 및 유사한 게임 정보를 볼 수 있습니다.
- **사용자 프로필**: '좋아요'한 게임을 추적하고 개인화된 추천을 확인할 수 있습니다.
- **라이트 & 다크 모드**: 로컬 스토리지를 통해 테마 상태를 유지하며, 자연스러운 테마 전환을 제공합니다.
- **완벽한 반응형 디자인**: 모바일 우선 디자인으로 모든 화면 크기에서 멋지게 보입니다.
- **고성능**: `React.lazy`와 `Suspense`를 이용한 라우트 레벨 코드 스플리팅으로 초기 로딩 속도를 최적화했습니다.
- **웹 접근성**: 키보드 네비게이션, ARIA 속성 등 웹 접근성을 고려하여 제작되었습니다.

## 🚀 기술 스택

- **프레임워크**: [React](https://reactjs.org/)
- **빌드 도구**: [Vite](https://vitejs.dev/)
- **언어**: [TypeScript](https://www.typescriptlang.org/)
- **라우팅**: [React Router v6](https://reactrouter.com/)
- **스타일링**: [Tailwind CSS](https://tailwindcss.com/)
- **아이콘**: [Lucide React](https://lucide.dev/)
- **린팅/포맷팅**: (ESLint/Prettier 추가 가능)

## 📂 프로젝트 구조

이 프로젝트는 코드베이스를 체계적이고 확장 가능하게 유지하기 위해 기능 중심의 구조를 따릅니다.

```
/src
├── App.tsx             # 라우팅 설정이 포함된 메인 애플리케이션 컴포넌트
├── components/         # 재사용 가능한 공용 UI 컴포넌트 (예: GameCard, Header)
├── contexts/           # React Context 프로바이더 (예: ThemeProvider)
├── lib/                # 유틸리티 함수 및 커스텀 훅 (예: useQueryParams)
├── mocks/              # 개발을 위한 Mock API 및 데이터
├── routes/             # 페이지 레벨 컴포넌트 (예: Home, Profile, GameDetail)
├── types.ts            # 전역 TypeScript 타입 정의
└── index.css           # 전역 스타일 및 Tailwind CSS 설정
```

## ⚙️ 시작하기

로컬 컴퓨터에서 프로젝트를 설정하고 실행하려면 다음 지침을 따르세요.

### 사전 준비

- [Node.js](https://nodejs.org/) (v18 이상 권장)
- [npm](https://www.npmjs.com/) 또는 [yarn](https://yarnpkg.com/)

### 설치 및 설정

1.  **저장소 클론:**
    ```bash
    git clone <저장소-URL>
    cd <저장소-디렉토리>
    ```

2.  **의존성 설치:**
    ```bash
    npm install
    ```

3.  **개발 서버 실행:**
    ```bash
    npm run dev
    ```
    애플리케이션은 `http://localhost:5173` 에서 실행됩니다 (만약 5173 포트가 사용 중이면 다른 포트에서 실행됩니다).

### 사용 가능한 스크립트

-   `npm run dev`: HMR(Hot Module Replacement)이 적용된 Vite 개발 서버를 시작합니다.
-   `npm run build`: 프로덕션용으로 애플리케이션을 컴파일하고 번들링합니다.
-   `npm run preview`: 프로덕션 빌드를 로컬에서 실행하여 배포 전에 미리 확인합니다.

## 🧠 아키텍처 결정 사항

### 라우팅 및 코드 스플리팅

-   **React Router**: 모든 클라이언트 사이드 라우팅을 관리합니다.
-   **지연 로딩(Lazy Loading)**: `src/routes/` 아래의 모든 페이지 레벨 컴포넌트는 `React.lazy()`를 사용하여 비동기적으로 로드되며, `App.tsx`에서 `<Suspense>`로 감싸집니다. 이를 통해 초기 페이지 로딩 시간을 크게 개선했습니다.
-   **레이아웃 라우트**: `Layout.tsx` 컴포넌트가 메인 페이지들을 감싸며 일관된 `Header`를 제공합니다. 또한 홈페이지(`/`)에서만 `Sidebar`를 조건부로 렌더링합니다.

### 상태 관리

-   **URL을 상태로 사용**: 필터나 정렬과 같은 전역 상태는 URL 쿼리 파라미터를 단일 정보 소스(Single Source of Truth)로 사용합니다. 커스텀 훅인 `useQueryParams`는 URL을 읽고 쓰는 로직을 추상화하여, 컴포넌트를 선언적으로 만들고 상태를 쉽게 공유할 수 있도록 합니다.
-   **React Context**: 현재 테마처럼 URL에 저장할 필요가 없는 UI 상태는 React Context를 사용합니다. `ThemeProvider`는 모든 컴포넌트에 테마 상태와 토글 함수를 제공합니다.

### 스타일링

-   **Tailwind CSS**: 모든 스타일링에 유틸리티 우선 CSS 프레임워크인 Tailwind CSS를 사용합니다.
-   **CSS 변수**: `index.css`에 라이트/다크 모드에 대한 커스텀 테마(색상, 간격, 반지름 등)를 CSS 변수를 사용하여 정의했습니다. 이를 통해 일관성 있고 관리하기 쉬운 테마를 구현했습니다.
-   **다크 모드**: `ThemeProvider`를 통해 `<html>` 요소에 `.dark` 클래스를 추가하거나 제거하는 방식으로 테마를 제어합니다.

### 데이터 페칭

-   **Mock API**: 현재 이 애플리케이션은 `src/mocks/api.ts`에 위치한 Mock API를 사용합니다. 이는 실제와 유사한 딜레이를 가진 비동기 데이터 페칭을 시뮬레이션하며, 필터링, 페이지네이션, 정렬을 지원합니다. 실제 백엔드 API로 쉽게 교체할 수 있도록 설계되었습니다.

### 개발자 경험

-   **절대 경로 임포트**: Vite와 TypeScript에 경로 별칭(예: `@/components/*`)을 설정하여 더 깔끔하고 유지보수하기 쉬운 임포트 구문을 사용합니다.
-   **TypeScript**: 전체 코드베이스는 TypeScript로 작성되어, 정적 타이핑을 통해 오류를 조기에 발견하고 코드 품질을 향상시킵니다.
