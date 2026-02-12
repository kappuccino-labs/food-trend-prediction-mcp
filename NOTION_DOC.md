# 음식 트렌드 데이터 수집 플랫폼

## 프로젝트 개요

| 항목 | 내용 |
|------|------|
| **프로젝트명** | Food Trend Data Platform |
| **목적** | 실시간 음식 트렌드(두바이 쿠키 등)를 자동 수집하여 분석 가능한 형태로 저장 |
| **GitHub** | https://github.com/EccentricJin/food-trend-platform |
| **기술 스택** | TypeScript, Node.js, Kafka (Confluent Cloud), MySQL 8.0 |
| **데이터 소스** | Google Custom Search, YouTube Data API v3, Naver Search/Shopping API |

---

## 아키텍처

### 데이터 흐름

```
[Google/YouTube/Naver API] → [Collector 서비스] → Kafka (5개 토픽) + MySQL (7개 테이블)
                                                        ↓
                                                [kafka-to-mysql-consumer] → MySQL
```

### 이중 저장 구조 (Dual Write)
- **경로 1 (Direct)**: 수집기에서 Kafka 전송과 동시에 MySQL에 직접 저장
- **경로 2 (Consumer)**: Kafka Consumer가 별도로 메시지를 읽어 MySQL에 저장
- DB 장애 시에도 Kafka 흐름은 중단되지 않음 (try-catch 보호)

---

## 프로젝트 구조

### 1. `shared-db/` — 공유 MySQL 모듈
| 파일 | 역할 |
|------|------|
| `connection.ts` | mysql2/promise 커넥션 풀 싱글톤 |
| `schema.ts` | 7개 테이블 DDL 자동 생성 (CREATE TABLE IF NOT EXISTS) |
| `types.ts` | DB Row 타입 인터페이스 |
| `repositories/*.ts` | 테이블별 insert / insertBatch 함수 |

### 2. `google-youtube-trend-collector/` — Google/YouTube/Naver 쇼핑 수집
| 스크립트 | 수집 대상 | Kafka 토픽 |
|---------|----------|-----------|
| `collect-google.ts` | Google 검색 결과 | `google-search-results` |
| `collect-youtube.ts` | YouTube 영상 정보 | `youtube-search-results` |
| `collect-ingredients.ts` | YouTube 재료 가격 영상 | `youtube-ingredient-prices` |
| `collect-naver-prices.ts` | Naver 쇼핑 재료 가격 | `naver-ingredient-prices` |
| `collect-all.ts` | 위 4개 전체 실행 | - |

### 3. `naver-food-trend-collector/` — Naver 트렌드 수집
| 스크립트 | 수집 대상 | Kafka 토픽 |
|---------|----------|-----------|
| `collect-trends.ts` | 뉴스/블로그/쇼핑 트렌드 | `naver-search-results` |
| `collect-ingredients.ts` | 재료별 검색 (가격통계) | `naver-search-results` |

### 4. `kafka-to-mysql-consumer/` — Kafka → MySQL 컨슈머
- 5개 토픽 동시 구독
- 토픽별 핸들러로 메시지 → DB Row 변환
- Graceful shutdown (SIGINT/SIGTERM)
- 100건마다 진행 로그 출력

### 5. `confluent-kafka/` — Kafka MCP Server
- Claude Desktop MCP 서버로 Kafka 토픽 관리

---

## MySQL 스키마 (7개 테이블)

### `collection_runs` — 수집 실행 기록
| 컬럼 | 타입 | 설명 |
|------|------|------|
| run_id | VARCHAR(36) PK | UUID |
| source | VARCHAR(50) | 데이터 소스 |
| collector | VARCHAR(100) | 컬렉터 이름 |
| status | ENUM | running / completed / failed |
| total_records | INT | 수집 건수 |
| started_at / completed_at | DATETIME | 시작/종료 시간 |

### `google_search_results` — Google 검색
| 컬럼 | 타입 | 설명 |
|------|------|------|
| category, keyword | VARCHAR | 카테고리, 검색어 |
| title, link, snippet | VARCHAR/TEXT | 검색 결과 정보 |
| total_results, search_time | VARCHAR/DECIMAL | 검색 통계 |

### `youtube_search_results` — YouTube 영상
| 컬럼 | 타입 | 설명 |
|------|------|------|
| video_id, video_title | VARCHAR | 영상 ID, 제목 |
| channel_title | VARCHAR | 채널명 |
| view_count, like_count, comment_count | BIGINT | 조회/좋아요/댓글 수 |

### `youtube_ingredient_prices` — YouTube 재료 가격
| 컬럼 | 타입 | 설명 |
|------|------|------|
| ingredient, keyword, period | VARCHAR | 재료명, 검색어, 기간 |
| avg_view_count, avg_like_count | BIGINT | 평균 조회/좋아요 |

### `naver_ingredient_prices` — Naver 쇼핑 재료 가격
| 컬럼 | 타입 | 설명 |
|------|------|------|
| ingredient, unit, keyword | VARCHAR | 재료, 단위, 검색어 |
| lprice, hprice | BIGINT | 최저/최고가 |
| product_title, mall_name, brand | VARCHAR | 상품 정보 |

### `naver_search_results` — Naver 트렌드 검색
| 컬럼 | 타입 | 설명 |
|------|------|------|
| msg_type, search_type | VARCHAR | 메시지/검색 타입 |
| category, keyword | VARCHAR | 카테고리, 검색어 |
| item_data | JSON | 검색 결과 (뉴스/블로그/쇼핑별 구조 상이) |

### `naver_ingredient_search_results` — Naver 재료 검색 (가격통계)
| 컬럼 | 타입 | 설명 |
|------|------|------|
| ingredient | VARCHAR | 재료명 |
| price_stats_min/max/avg/count | BIGINT/INT | 가격 통계 |
| item_data | JSON | 검색 결과 상세 |

---

## API 키 발급 가이드

### 1. Confluent Cloud (Kafka)
1. https://confluent.cloud 접속 → 회원가입
2. Environment → Cluster 생성 (Basic, ap-northeast-2)
3. API Keys → Global Access로 키 발급
4. `KAFKA_BOOTSTRAP_SERVERS`, `KAFKA_API_KEY`, `KAFKA_API_SECRET` 획득

### 2. Google Custom Search API
1. https://console.cloud.google.com → 프로젝트 생성
2. API 및 서비스 → Custom Search API 활성화
3. 사용자 인증 정보 → API 키 생성 → `GOOGLE_API_KEY`
4. https://programmablesearchengine.google.com → 검색 엔진 생성 → `GOOGLE_CSE_ID`

### 3. YouTube Data API v3
1. Google Cloud Console → YouTube Data API v3 활성화
2. 같은 API 키 사용 가능 → `YOUTUBE_API_KEY`

### 4. Naver Search/Shopping API
1. https://developers.naver.com → 애플리케이션 등록
2. 사용 API: 검색 선택
3. `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` 획득

---

## 실행 방법

### 환경 설정
```bash
# 각 프로젝트에서 .env.example을 .env로 복사
cp .env.example .env
# 실제 API 키와 DB 비밀번호 입력
```

### MySQL DB 초기화
```sql
CREATE DATABASE food_trend_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'food_trend_user'@'localhost' IDENTIFIED WITH mysql_native_password BY 'password';
GRANT ALL PRIVILEGES ON food_trend_db.* TO 'food_trend_user'@'localhost';
```

### 실행 커맨드

| 목적 | 디렉토리 | 커맨드 |
|------|---------|--------|
| shared-db 빌드 | `shared-db/` | `npm install && npm run build` |
| Google 수집 | `google-youtube-trend-collector/` | `npm run collect:google` |
| YouTube 수집 | `google-youtube-trend-collector/` | `npm run collect:youtube` |
| YouTube 재료 | `google-youtube-trend-collector/` | `npm run collect:ingredients` |
| Naver 쇼핑 | `google-youtube-trend-collector/` | `npm run collect:naver` |
| 전체 수집 | `google-youtube-trend-collector/` | `npm run collect:all` |
| Naver 트렌드 | `naver-food-trend-collector/` | `npm run collect:trends` |
| Naver 재료 | `naver-food-trend-collector/` | `npm run collect:ingredients` |
| Kafka Consumer | `kafka-to-mysql-consumer/` | `npm run consume` |

---

## 주요 설계 결정 사항

1. **이중 저장**: Kafka와 MySQL 동시 저장으로 데이터 안정성 확보. DB 장애 시에도 Kafka로 복구 가능
2. **shared-db 모듈**: 코드 중복 방지를 위해 DB 로직을 별도 패키지로 분리, `file:` 참조로 연결
3. **collection_runs 테이블**: 수집 실행마다 UUID를 부여하여 추적성 확보
4. **Naver 테이블 분리**: 트렌드 검색(`naver_search_results`)과 재료 검색(`naver_ingredient_search_results`)을 분리. 재료 테이블에만 가격통계 컬럼 존재
5. **item_data JSON 컬럼**: 네이버 검색 타입별(뉴스/블로그/쇼핑) 결과 구조가 상이하므로 JSON으로 유연하게 저장
6. **mysql_native_password**: MySQL 8.0의 caching_sha2_password 기본값 대신 사용 (Node.js 호환성)
