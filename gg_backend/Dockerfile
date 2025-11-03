# syntax=docker/dockerfile:1

############################
# 1) Build stage (Gradle)
############################
FROM gradle:8.10.2-jdk21-alpine AS build
WORKDIR /workspace

# Gradle 캐시 최적화: 설정/의존성 먼저 복사
COPY gradle/ gradle/
COPY gradlew settings.gradle build.gradle ./
# (버전 카탈로그 사용시) 아래 줄 주석 해제
# COPY gradle/libs.versions.toml gradle/libs.versions.toml

RUN chmod +x gradlew
# 의존성만 먼저 받아 캐시 확보 (실패해도 캐시 남도록 || true)
RUN ./gradlew --no-daemon dependencies || true

# 실제 소스 복사 후 빌드
COPY src/ src/
RUN ./gradlew --no-daemon clean bootJar

############################
# 2) Runtime stage 
############################
FROM eclipse-temurin:21-jre

WORKDIR /app

# 보통 Spring Boot는 8080 사용
EXPOSE 8080

# 운영용 기본 환경
ENV TZ=Asia/Seoul \
    SPRING_PROFILES_ACTIVE=prod \
    JAVA_OPTS="-XX:+UseG1GC -XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom"

# 빌드 산출물 복사 (생성되는 jar 이름 패턴에 맞춰 조정)
# build/libs 안에 하나만 나오도록 설정되어 있다면 * 로 충분
COPY --from=build /workspace/build/libs/*.jar /app/app.jar

RUN groupadd -r app && useradd -r -g app app
USER app

ENTRYPOINT ["sh","-c","java $JAVA_OPTS -jar /app/app.jar"]
