# CRON Job Setup for SMS Alerts

## Problem
Railway services can go to sleep after ~10 minutes of inactivity, which prevents in-process CRON jobs from running.

## Solution Options

### Option 1: Keep-Alive Mechanism (Current Implementation) ✅
The backend now includes a keep-alive mechanism that pings the health endpoint every 5 minutes to prevent the service from sleeping.

**How it works:**
- Automatically pings `/health` endpoint every 5 minutes
- Keeps the service awake so CRON jobs can run
- Uses `RAILWAY_PUBLIC_DOMAIN` environment variable (auto-set by Railway)

**Required Environment Variable:**
- `RAILWAY_PUBLIC_DOMAIN` - Automatically set by Railway (no action needed)
- OR manually set `KEEP_ALIVE_URL=https://your-backend-url.railway.app/health`

**Pros:**
- ✅ Simple, no additional setup
- ✅ Works with existing code
- ✅ Free tier compatible

**Cons:**
- ⚠️ Service must stay running (uses resources)
- ⚠️ May not work if Railway enforces strict sleep policies

---

### Option 2: Railway Native Cron Jobs (Recommended for Production) 🚀

Railway now supports native Cron Jobs that run independently of your main service.

**Setup Steps:**

1. **Create a new Cron Job service in Railway:**
   - Go to your Railway project
   - Click "New" → "Cron Job"
   - Name it "Daily SMS Alert"

2. **Configure the Cron Job:**
   - **Schedule:** `0 9 * * *` (9:00 AM daily)
   - **Timezone:** Asia/Manila (UTC+8)
   - **Command:** 
     ```bash
     curl -X GET "https://your-backend-url.railway.app/api/notifications/sms-alert?force=0"
     ```
   - Replace `your-backend-url.railway.app` with your actual backend URL

3. **Environment Variables (if needed):**
   - No additional env vars needed (uses public endpoint)

**Pros:**
- ✅ Runs independently (service can sleep)
- ✅ More reliable
- ✅ Better resource management
- ✅ No keep-alive overhead

**Cons:**
- ⚠️ Requires Railway Cron Jobs feature (may need paid plan)
- ⚠️ Slight additional setup

---

### Option 3: External Cron Service (Alternative)

Use a free external cron service like:
- **cron-job.org**
- **EasyCron**
- **UptimeRobot** (with monitoring)

**Setup:**
1. Create account on external service
2. Add new cron job
3. Set schedule: `0 9 * * *` (9:00 AM daily, Asia/Manila timezone)
4. Set URL: `https://your-backend-url.railway.app/api/notifications/sms-alert?force=0`
5. Set method: GET

**Pros:**
- ✅ Free tier available
- ✅ Works with any hosting
- ✅ Reliable

**Cons:**
- ⚠️ External dependency
- ⚠️ Additional service to manage

---

## Current Status

✅ **Keep-alive mechanism is active** - The service will ping itself every 5 minutes to stay awake.

## Testing

Test the SMS alert manually:
```bash
curl "https://your-backend-url.railway.app/api/notifications/sms-alert?force=1"
```

The `force=1` parameter bypasses the "already sent today" check for testing.

## Verification

After deployment, verify:
1. Check Railway logs for "Keep-alive ping successful" messages every 5 minutes
2. Check logs at 9:00 AM PHT for "Running Daily SMS Alert"
3. Verify SMS is received at the configured `ADMIN_PHONE` number





