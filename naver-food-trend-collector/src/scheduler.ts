import "dotenv/config";
import cron from "node-cron";
import { runCollectTrends } from "./collect-trends.js";
import { runCollectIngredients } from "./collect-ingredients.js";

const CRON_EXPRESSION = process.env.COLLECT_INTERVAL_CRON ?? "0 * * * *";
const RUN_ON_START = process.env.RUN_ON_START !== "false";

let isRunning = false;

async function runAll(): Promise<void> {
  if (isRunning) {
    console.log("[Scheduler] 이전 수집이 아직 실행 중입니다. 건너뜁니다.");
    return;
  }
  isRunning = true;
  const startTime = new Date();
  console.log(`\n${"=".repeat(60)}`);
  console.log(`[Scheduler] 수집 시작: ${startTime.toLocaleString("ko-KR")}`);
  console.log("=".repeat(60));

  try {
    console.log("\n[Scheduler] 1/2 - Naver 트렌드 + 가격전망 수집 시작...");
    await runCollectTrends();
    console.log("[Scheduler] 1/2 - Naver 트렌드 수집 완료");
  } catch (e) {
    console.error("[Scheduler] 트렌드 수집 실패:", (e as Error).message);
  }

  try {
    console.log("\n[Scheduler] 2/2 - Naver 재료 가격 + 전망 수집 시작...");
    await runCollectIngredients();
    console.log("[Scheduler] 2/2 - Naver 재료 수집 완료");
  } catch (e) {
    console.error("[Scheduler] 재료 수집 실패:", (e as Error).message);
  }

  isRunning = false;
  const elapsed = ((Date.now() - startTime.getTime()) / 1000).toFixed(1);
  console.log(`\n[Scheduler] 수집 완료 (${elapsed}초 소요)`);
  console.log(`[Scheduler] 다음 실행: cron="${CRON_EXPRESSION}"`);
}

let scheduledTask: cron.ScheduledTask | null = null;

function shutdown() {
  console.log("\n[Scheduler] 종료 중...");
  if (scheduledTask) scheduledTask.stop();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function start() {
  console.log("[Scheduler] Naver Food Trend Collector 스케줄러 시작");
  console.log(`[Scheduler] Cron: ${CRON_EXPRESSION}`);
  console.log(`[Scheduler] 즉시 실행: ${RUN_ON_START}`);

  if (RUN_ON_START) {
    await runAll();
  }

  scheduledTask = cron.schedule(CRON_EXPRESSION, () => {
    runAll().catch((e) => console.error("[Scheduler] 예기치 않은 오류:", e));
  }, { timezone: "Asia/Seoul" });

  console.log("[Scheduler] 스케줄러 대기 중...");
}

start().catch((e) => {
  console.error("[Scheduler] 치명적 오류:", (e as Error).message);
  process.exit(1);
});
