# gg_frontend/Dockerfile
FROM node:20-alpine

WORKDIR /app

# 빌드 타임 환경변수(원하면 compose에서 넘기면 됨)
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

# 패키지 매니저/lock 파일 자동 감지 후 설치 → 빌드
# (호스트의 ./gg_frontend 가 /app 으로 마운트되므로 복사 불필요)
CMD [ "sh", "-lc", "\
  if [ -f pnpm-lock.yaml ]; then npm -g i pnpm && pnpm i --frozen-lockfile; \
  elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci --no-audit --no-fund; \
  else npm i --no-audit --no-fund; fi && \
  npm run build \
" ]
