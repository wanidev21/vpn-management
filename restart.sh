#!/bin/bash
# 사용법:
#   bash restart.sh        → 코드 변경 시 (이미지 재빌드 포함)
#   bash restart.sh --env  → .env.docker 값만 변경 시 (재빌드 없이 빠름)

PID=$(lsof -ti:3000 2>/dev/null)
if [ -n "$PID" ]; then
  echo "포트 3000 점유 프로세스(PID: $PID) 종료 중..."
  kill -9 $PID
  sleep 1
fi

if [ "$1" = "--env" ]; then
  echo "환경변수만 반영하여 재시작합니다 (재빌드 없음)..."
  docker compose up -d
else
  echo "이미지를 재빌드하고 재시작합니다..."
  docker compose up --build -d
fi
