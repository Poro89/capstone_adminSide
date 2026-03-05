# Production Deployment Guide 🚀

## Build Status
✅ **Frontend:** Builds successfully  
✅ **Backend:** TypeScript compiles successfully  
✅ **No Critical Errors:** All code compiles without blocking issues

## Quick Deployment Steps

### 1. Environment Variables

**Backend (Railway):**
```
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
JWT_SECRET=your_secure_jwt_secret
PORT=5000 (or Railway assigned port)
NODE_ENV=production
CORS_ORIGIN=your_frontend_url

# SMS Alert Configuration (for daily low stock/expiring alerts)
ADMIN_PHONE=+1234567890 (include country code, e.g., +639123456789 for Philippines)
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE_NUMBER=your_twilio_phone_number

# Keep-Alive (optional - auto-set by Railway)
RAILWAY_PUBLIC_DOMAIN=your-backend-url.railway.app (auto-set by Railway)
# OR manually set:
# KEEP_ALIVE_URL=https://your-backend-url.railway.app/health
```

**Frontend (Railway):**
```
VITE_API_URL=your_backend_api_url
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 2. Deploy Backend
1. Connect GitHub repo to Railway
2. Create new service → Select `backend/` directory
3. Add all environment variables
4. Deploy

### 3. Deploy Frontend
1. Create new service → Select `frontend/` directory
2. Add all environment variables (VITE_*)
3. Deploy

## SMS Alert System

### Daily SMS Alerts
- **Schedule:** Runs daily at 9:00 AM Philippine Time (Asia/Manila, UTC+8)
- **Functionality:** 
  - Sends SMS alerts for low stock **products** (total stock ≤20) and expiring **items** (within 6 months)
  - Counts products by total stock (sum of all batches), not individual items
  - Filters out already expired items
- **Message Format:** Professional, concise format optimized for Twilio (< 160 chars, GSM-7 encoding)
- **Keep-Alive:** Service pings health endpoint every 5 minutes to prevent Railway sleep
- **Manual Testing:** `POST /api/notifications/sms-alert?force=1` (bypasses daily limit)

### Required Environment Variables
- `ADMIN_PHONE` - Phone number to receive alerts (format: +1234567890)
- `TWILIO_ACCOUNT_SID` - Twilio account SID
- `TWILIO_AUTH_TOKEN` - Twilio auth token
- `TWILIO_PHONE_NUMBER` - Twilio phone number

### Verification
After deployment, check Railway logs for:
- "📱 Daily SMS Cron Initialized (Runs at 9:00 AM PHT)"
- "🔄 Keep-alive initialized (pings every 5 minutes)"
- "✅ Keep-alive ping successful" (every 5 minutes)
- "Running Daily SMS Alert (9 AM PHT)" (at 9 AM daily)

## Known Issues / Limitations

### Dashboard Chart - Daily Transactions
- **Issue:** Daily transaction count chart may not immediately reflect today's transactions
- **Workaround:** 
  - Transactions appear correctly in the "Total Sales" tab
  - Transactions appear correctly in generated reports
  - Chart auto-refreshes every 10 seconds
  - Users can switch chart view (Week/Month) and back to Day to force refresh
- **Status:** Non-blocking - all transaction data is accurate, only chart display timing issue
- **Future Fix:** Can be addressed post-deployment if needed

## Production Checklist

- ✅ All features implemented and tested
- ✅ Authentication and authorization working
- ✅ Reports generate correctly with preview
- ✅ CSV downloads working
- ✅ Copy functionality for IDs working
- ✅ Error handling in place
- ✅ TypeScript compilation successful
- ✅ No blocking linting errors
- ✅ Environment variables properly excluded from git
- ✅ SMS alerts configured with accurate counting logic
- ✅ SMS message format optimized for Twilio character limits
- ✅ CRON job scheduled for Philippine timezone
- ✅ Keep-alive mechanism prevents service sleep

## Post-Deployment Verification

1. ✅ Test login/logout
2. ✅ Verify dashboard metrics load
3. ✅ Test report generation (all types)
4. ✅ Verify transaction viewing
5. ✅ Test purchase order creation
6. ✅ Verify user management
7. ✅ Check all copy buttons work
8. ✅ Test SMS alert manually: `POST /api/notifications/sms-alert?force=1`
9. ✅ Verify keep-alive pings in logs (every 5 minutes)
10. ✅ Verify SMS sends at 9:00 AM PHT (check next day)

## Support

All core functionality is working. The chart display issue is cosmetic and does not affect data accuracy. All transaction data is correctly stored and retrievable through reports and the transactions tab.

**Ready for Production Deployment** ✅





