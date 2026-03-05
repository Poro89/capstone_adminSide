import cron from "node-cron";
import axios from "axios";
import { sendInventorySMSAlertCron } from "../controllers/inventorySms.controller";

// Keep-alive function to prevent Railway service from sleeping
function startKeepAlive() {
  const keepAliveUrl = process.env.KEEP_ALIVE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN 
    ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}/health`
    : null);

  if (!keepAliveUrl) {
    return;
  }

  // Ping health endpoint every 5 minutes to prevent sleep
  cron.schedule("*/5 * * * *", async () => {
    try {
      const response = await axios.get(keepAliveUrl, {
        headers: { 'User-Agent': 'Railway-KeepAlive' },
        timeout: 10000 // 10 second timeout
      });
    } catch (error: any) {
      console.error("Keep-alive ping failed:", error.message || error);
    }
  }, {
    timezone: "Asia/Manila"
  });
}

export function startDailySmsCron() {
  // Start keep-alive to prevent service sleep
  startKeepAlive();

  // Schedule daily SMS at 9 PM PHT (changed from 9 AM)
  cron.schedule("0 21 * * *", async () => {
    await sendInventorySMSAlertCron();
  }, {
    timezone: "Asia/Manila"
  });
}