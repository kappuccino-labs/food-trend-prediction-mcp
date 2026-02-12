# Food Trend Prediction MCP

음식 트렌드 데이터 수집 + 가격 전망 예측 파이프라인

## 개요

네이버, Google, YouTube API를 활용하여 두바이 쫀득 쿠키, 유행 디저트/음식/카페 트렌드 데이터를 **매시간 자동 수집**하고, 식재료 가격 전망 데이터를 함께 수집하는 플랫폼입니다.

Kafka (Confluent Cloud) + MySQL 이중 저장 구조로, 실시간 스트리밍과 영구 저장을 동시에 지원합니다.

## 프로젝트 구조

```
food-trend-prediction-mcp/
├── shared-db/                          # 공용 MySQL 모듈 (7테이블 스키마, Repository 패턴)
├── google-youtube-trend-collector/     # Google/YouTube/Naver쇼핑 수집기
├── naver-food-trend-collector/         # Naver 뉴스/블로그/쇼핑 수집기
├── kafka-to-mysql-consumer/            # Kafka → MySQL 소비자
├── confluent-kafka/                    # Kafka 관리 MCP 서버
└── NOTION_DOC.md                       # 프로젝트 문서
```

## 수집 카테고리

### 트렌드 수집
| 카테고리 | 키워드 예시 |
|---------|-----------|
| 두바이쿠키 | 두바이 초콜릿 쿠키, 두바이 쫀득 쿠키 레시피 |
| 유행디저트 | 크럼블쿠키, 약과, 소금빵, 휘낭시에 |
| 유행음식 | 마라탕, 로제떡볶이, 제로음료, 오마카세 |
| 유행카페 | 성수/을지로 카페, 카페 디저트 |
| **가격전망** | 식재료/카카오/밀가루/버터/설탕/달걀 가격 전망 2026 |
| **디저트시장전망** | 디저트 시장 전망, 베이커리 시장 전망 |

### 재료 가격 수집
피스타치오, 카다이프, 다크초콜릿, 타히니, 무염버터, 설탕, 박력분, 달걀, 바닐라 익스트랙트, 두바이쿠키 완제품

각 재료별 가격 전망 키워드도 함께 수집합니다.

## 스케줄러 (자동 수집)

각 수집기에 `node-cron` 기반 스케줄러가 포함되어 있습니다.

```bash
# 매시간 자동 수집 시작
cd google-youtube-trend-collector && npm run scheduler
cd naver-food-trend-collector && npm run scheduler
```

### 환경변수
| 변수 | 기본값 | 설명 |
|-----|-------|------|
| `COLLECT_INTERVAL_CRON` | `0 * * * *` | Cron 표현식 (기본: 매시간) |
| `RUN_ON_START` | `true` | 시작 시 즉시 1회 실행 여부 |

### Cron 표현식 예시
- `0 * * * *` — 매시간
- `*/30 * * * *` — 30분마다
- `0 */2 * * *` — 2시간마다
- `0 9,18 * * *` — 오전 9시, 오후 6시

## 실행 방법

### 1. 환경변수 설정
```bash
# 각 프로젝트 폴더에서
cp .env.example .env
# .env 파일에 API 키 입력
```

### 2. 의존성 설치
```bash
cd shared-db && npm install
cd google-youtube-trend-collector && npm install
cd naver-food-trend-collector && npm install
```

### 3. 개별 수집
```bash
# Google 검색 수집
cd google-youtube-trend-collector && npm run collect:google

# YouTube 검색 수집
cd google-youtube-trend-collector && npm run collect:youtube

# Naver 트렌드 수집
cd naver-food-trend-collector && npm run collect:trends

# Naver 재료 가격 수집
cd naver-food-trend-collector && npm run collect:ingredients
```

### 4. 스케줄러 (매시간 자동)
```bash
cd google-youtube-trend-collector && npm run scheduler
cd naver-food-trend-collector && npm run scheduler
```

## 기술 스택

- **Runtime**: Node.js + TypeScript (ES2022)
- **Scheduler**: node-cron
- **Message Queue**: Apache Kafka (Confluent Cloud)
- **Database**: MySQL (mysql2/promise)
- **APIs**: Naver Search API, Google Custom Search API, YouTube Data API v3

## 필요한 API 키

| API | 발급처 |
|-----|-------|
| Kafka (Confluent Cloud) | https://confluent.cloud |
| Naver Search API | https://developers.naver.com |
| Google Custom Search API | https://console.cloud.google.com |
| YouTube Data API v3 | https://console.cloud.google.com |
| MySQL | 로컬 또는 클라우드 DB |

## 라이선스

ISC
