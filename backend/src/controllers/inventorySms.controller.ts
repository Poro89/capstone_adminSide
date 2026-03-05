import { RequestHandler } from "express";
import { supabase } from "../config/database";
import { sendSMS } from "../services/sms";
import { smsSentToday, logSmsSend } from "../services/smsLog";

// ======================================================
//  Manual Trigger (Postman) – HAS req + res
// ======================================================
export const sendInventorySMSAlert: RequestHandler = async (req, res) => {
  try {
    // Force resend for testing
    // Example: /api/notifications/sms-alert?force=1
    const force = req.query.force === "1";

    const result = await sendInventorySMSAlertCron(force);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ message: err.message });
  }
};

// ======================================================
// Cron Version – NO req/res
// Sends DAILY SALES summary instead of inventory alerts
// ======================================================
export async function sendInventorySMSAlertCron(force = false) {
  const ADMIN_PHONE = process.env.ADMIN_PHONE;

  if (!ADMIN_PHONE)
    return { smsSent: false, message: "ADMIN_PHONE missing" };

  // Check if already sent today (skip unless forced)
  const alreadySent = await smsSentToday();
  if (alreadySent && !force) {
    return { smsSent: false, reason: "already_sent_today" };
  }

  // GET TODAY'S SALES DATA
  // Calculate today's date range in Manila timezone
  const now = new Date();
  const phTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Manila" }));
  
  // Set to start of today (00:00:00) in Manila time
  const todayStart = new Date(phTime);
  todayStart.setHours(0, 0, 0, 0);
  
  // Set to end of today (23:59:59) in Manila time
  const todayEnd = new Date(phTime);
  todayEnd.setHours(23, 59, 59, 999);

  // Query transactions for today only
  const { data: todayTransactions, error: txError } = await supabase
    .from("Transaction")
    .select("TransactionID, Total, OrderDateTime")
    .gte("OrderDateTime", todayStart.toISOString())
    .lte("OrderDateTime", todayEnd.toISOString());

  if (txError) throw txError;

  // Calculate today's sales metrics
  const transactionCount = todayTransactions?.length || 0;
  const totalSales = (todayTransactions ?? []).reduce(
    (sum, t) => sum + Number(t.Total || 0), 
    0
  );

  // Get units sold today (optional - can be removed if SMS needs to be shorter)
  let unitsSold = 0;
  if (transactionCount > 0) {
    const transactionIds = todayTransactions!.map(t => t.TransactionID);
    const { data: items, error: itemsError } = await supabase
      .from("Transaction_Item")
      .select("Quantity")
      .in("TransactionID", transactionIds);
    
    if (!itemsError) {
      unitsSold = (items ?? []).reduce(
        (sum, item) => sum + Number(item.Quantity || 0),
        0
      );
    }
  }

  // FORMAT SMS MESSAGE
  // Professional, concise format optimized for Twilio
  // Target: < 160 chars for single SMS segment (GSM-7 encoding)
  
  const dateStr = phTime.toLocaleDateString("en-US", { 
    month: "short", 
    day: "numeric", 
    year: "numeric",
    timeZone: "Asia/Manila"
  });

  // Format sales amount (e.g., "5,234.50" or "0.00")
  const salesFormatted = totalSales.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  // Professional, concise format
  // Example output: ~90-110 characters (well under 160 limit)
  const text = 
    `JAMBOS PHARMACY\n` +
    `Daily Sales Report\n` +
    `Sales: PHP ${salesFormatted}\n` +
    `Transactions: ${transactionCount}\n` +
    `${dateStr}`;
  
  // Character count validation
  if (text.length > 160) {
    console.warn(`SMS message length (${text.length}) exceeds recommended limit`);
  }

  // SEND SMS
  const sms = await sendSMS(ADMIN_PHONE, text);

  // Log only if successful 
  if (sms) await logSmsSend();

  return { 
    smsSent: !!sms, 
    totalSales, 
    transactionCount, 
    unitsSold,
    date: dateStr,
    sms 
  };
}