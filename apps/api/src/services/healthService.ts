import * as healthRepo from "@/db/healthRepo";

let cachedStatus = null;
let lastCheckTime = 0;
const CACHE_TTL_MS = 20000;

export async function healthCheck() {
  const now = Date.now();

  if (cachedStatus && now - lastCheckTime < CACHE_TTL_MS) {
    return cachedStatus;
  }

  const healthStatus = {
    status: "ok",
    timestamp: new Date().toISOString(),
  };
  let dbHealth: string;
  try {
    dbHealth = await healthRepo.dbHealth();
  } catch {
    dbHealth = "error";
  }

  if (dbHealth === "error") {
    healthStatus.status = "degraded";
  }
  cachedStatus = healthStatus;
  lastCheckTime = now;

  return healthStatus;
}
