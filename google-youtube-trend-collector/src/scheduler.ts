import "dotenv/config";
import cron from "node-cron";
import { runCollectGoogle } from "./collect-google.js";
import { runCollectYouTube } from "./collect-youtube.js";
import { runCollectIngredients } from "./collect-ingredients.js";
import { runCollectNaverPrices } from "./collect-naver-prices.js";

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

  const tasks = [
    { name: "Google 검색 + 가격전망", fn: runCollectGoogle },
    { name: "YouTube 영상 + 가격전망", fn: runCollectYouTube },
    { name: "YouTube 재료 가격", fn: runCollectIngredients },
    { name: "Naver 쇼핑 가격", fn: runCollectNaverPrices },
  ];

  for (let i = 0; i < tasks.length; i++) {
    const { name, fn } = tasks[i];
    try {
      console.log(`\n[Scheduler] ${i + 1}/${tasks.length} - ${name} 수집 시작...`);
      await fn();
      console.log(`[Scheduler] ${i + 1}/${tasks.length} - ${name} 수집 완료`);
    } catch (e) {
      console.error(`[Scheduler] ${name} 수집 실패:`, (e as Error).message);
    }
  }

  isRunning = false;
  const elapsed = ((Date.now() - startTime.getTime()) / 1000).toFixed(1);
  console.log(`\n[Scheduler] 전체 수집 완료 (${elapsed}초 소요)`);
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
  console.log("[Scheduler] Google/YouTube Trend Collector 스케줄러 시작");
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
