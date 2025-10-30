# --- Build stage ---
FROM node:20-alpine AS build
WORKDIR /app

# 패키지 먼저 복사 후 설치(캐시 최적화)
COPY package.json package-lock.json* pnpm-lock.yaml* yarn.lock* ./
# 사용 중인 매니저에 맞춰 하나만 쓰이니 에러 무시되도록 처리
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; \
    elif [ -f pnpm-lock.yaml ]; then npm -g i pnpm && pnpm i --frozen-lockfile; \
    elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; \
    else npm i --no-audit --no-fund; fi

# 앱 소스 복사
COPY . .

# Vite 환경변수 주입 (compose에서 --build-arg로 전달)
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

# 빌드
RUN npm run build

# --- Export stage ---
# 산출물을 /dist에 두고, 런타임에 /web-build로 복사하게 사용
FROM alpine:3.20 AS export
WORKDIR /export
COPY --from=build /app/dist ./dist
# 기본 엔트리포인트는 없음 (compose에서 copy만 수행)
