import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

const recipient = process.argv[2] || "+919999999999";
const message = process.argv[3] || "Your Vismrit verification OTP is 123456";

const apiKey = process.env.TEXTBEE_API_KEY;
const deviceId = process.env.TEXTBEE_DEVICE_ID;
const simSubscriptionId = process.env.TEXTBEE_SIM_SUBSCRIPTION_ID
  ? parseInt(process.env.TEXTBEE_SIM_SUBSCRIPTION_ID, 10)
  : undefined;

if (!apiKey) {
  console.error("❌ Error: TEXTBEE_API_KEY is not defined in .env.local");
  process.exit(1);
}

console.log(`📱 Sending TextBee SMS...`);
console.log(`- Recipient: ${recipient}`);
console.log(`- Message:   ${message}`);
console.log(`- Device ID: ${deviceId || "(Auto default/recent heartbeat)"}`);
if (simSubscriptionId) {
  console.log(`- SIM Slot:  Subscription ID ${simSubscriptionId}`);
}

try {
  const payload = {
    recipients: [recipient],
    message,
  };

  if (deviceId) {
    payload.deviceId = deviceId;
  }
  if (simSubscriptionId) {
    payload.simSubscriptionId = simSubscriptionId;
  }

  const response = await fetch(
    "https://api.textbee.dev/api/v1/gateway/send-sms",
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );

  const result = await response.json().catch(() => ({}));

  console.log("\n📡 HTTP Status:", response.status);
  console.log("📦 Raw TextBee Response:", JSON.stringify(result, null, 2));

  if (!response.ok || (result.data && result.data.success === false)) {
    const errorMsg =
      result.error ||
      result.message ||
      result.data?.message ||
      `HTTP error ${response.status}`;
    console.error(`\n❌ SMS Send Failed: ${errorMsg}`);
    process.exit(1);
  }

  console.log("\n✅ Success! SMS added to queue for delivery.");
} catch (error) {
  console.error("\n❌ Network / Execution Error:", error.message || error);
  process.exit(1);
}
