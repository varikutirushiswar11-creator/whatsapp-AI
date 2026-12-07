# WhatsApp Business Platform Cloud API Setup

## Prerequisites

1. A Meta Developer account at https://developers.facebook.com
2. A Meta App with the **WhatsApp** product added
3. A WhatsApp Business Account & Phone Number ID

## Step-by-Step Configuration

1. **Get Credentials** from Meta App Dashboard -> WhatsApp -> API Setup:
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_ACCESS_TOKEN` (use a permanent System User token for production)
   - `WHATSAPP_APP_SECRET` (from App Settings -> Basic -> App Secret)

2. **Set Environment Variables** in `.env`:
   ```env
   WHATSAPP_MODE=live
   WHATSAPP_API_VERSION=v21.0
   WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
   WHATSAPP_ACCESS_TOKEN=your_permanent_access_token
   WHATSAPP_VERIFY_TOKEN=choose_a_strong_random_verify_token
   WHATSAPP_APP_SECRET=your_meta_app_secret
   ```

3. **Configure Webhook in Meta Dashboard**:
   - **Callback URL**: `https://your-domain.com/webhook/whatsapp`
   - **Verify Token**: Must match `WHATSAPP_VERIFY_TOKEN`
   - Subscribe to the `messages` webhook field.

4. **Verify**:
   - Check `GET /health` to confirm `whatsapp.mode === "live"`.
   - Send `"Hi"` to your WhatsApp Business number and monitor events in the Admin Dashboard under **Logs & Webhooks**.
