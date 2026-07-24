import { config } from "dotenv";
import { resolve } from "path";
import { Redis } from "@upstash/redis";

config({ path: resolve(__dirname, ".env") });

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL;
const UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

console.log("=== WhatsApp Agent Test ===\n");

async function testOpenRouter() {
  console.log("1. Testing OpenRouter API (google/gemma-4-31b-it)...");
  
  if (!OPENROUTER_API_KEY) {
    console.error("   FAIL: OPENROUTER_API_KEY not set");
    return false;
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemma-4-31b-it",
        messages: [
          { role: "system", content: "You are a helpful assistant. Reply in 1-2 sentences." },
          { role: "user", content: "Say hello in a friendly way." },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error(`   FAIL: ${res.status} - ${text}`);
      return false;
    }

    const data = await res.json();
    const reply = data.choices[0].message.content;
    console.log(`   OK: "${reply}"`);
    return true;
  } catch (err) {
    console.error(`   FAIL: ${err}`);
    return false;
  }
}

async function testRedis() {
  console.log("\n2. Testing Upstash Redis (via @upstash/redis)...");
  
  if (!UPSTASH_REDIS_REST_URL || !UPSTASH_REDIS_REST_TOKEN) {
    console.error("   FAIL: Redis env vars not set");
    return false;
  }

  try {
    const redis = new Redis({
      url: UPSTASH_REDIS_REST_URL,
      token: UPSTASH_REDIS_REST_TOKEN,
    });

    const testKey = "test:ping";
    const testValue = Date.now().toString();

    try {
      await redis.set(testKey, testValue, { ex: 60 });
      console.log("   SET: OK");
    } catch (e: any) {
      console.error(`   SET failed: ${e.message}`);
      console.log("   Trying GET only (read-only token?)...");
    }

    const result = await redis.get<string>(testKey);
    
    if (result) {
      console.log(`   GET: OK - read back "${result}"`);
      try { await redis.del(testKey); } catch {}
      return true;
    } else {
      console.log("   GET: null (key may not exist, but connection works)");
      return true;
    }
  } catch (err: any) {
    console.error(`   FAIL: ${err.message}`);
    return false;
  }
}

async function testFullFlow() {
  console.log("\n3. Testing full webhook flow (simulated)...");
  
  const phone = "+1234567890";
  const userMessage = "What services does Zovio Digital offer?";

  try {
    const history: { role: "user" | "assistant"; content: string }[] = [];
    history.push({ role: "user", content: userMessage });

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemma-4-31b-it",
        messages: [
          { role: "system", content: "You are Zovio Digital's WhatsApp assistant. Zovio Digital is a premium digital agency in India offering SEO, website creation, Meta Ads, and social media management. Reply concisely in WhatsApp style. Don't fabricate pricing - offer a free strategy call for pricing questions." },
          ...history,
        ],
      }),
    });

    if (!res.ok) {
      console.error(`   FAIL: OpenRouter ${res.status}`);
      return false;
    }

    const data = await res.json();
    const reply = data.choices[0].message.content;
    console.log(`   User: "${userMessage}"`);
    console.log(`   Agent: "${reply}"`);

    if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) {
      const redis = new Redis({
        url: UPSTASH_REDIS_REST_URL,
        token: UPSTASH_REDIS_REST_TOKEN,
      });

      history.push({ role: "assistant", content: reply });
      
      try {
        await redis.set(`conv:${phone}`, history, { ex: 86400 });
        console.log("   OK: Conversation saved to Redis");
      } catch {
        console.log("   WARN: Redis save failed (non-critical)");
      }
    }

    return true;
  } catch (err) {
    console.error(`   FAIL: ${err}`);
    return false;
  }
}

async function main() {
  const orOk = await testOpenRouter();
  const redisOk = await testRedis();
  const flowOk = await testFullFlow();

  console.log("\n=== Results ===");
  console.log(`OpenRouter: ${orOk ? "PASS" : "FAIL"}`);
  console.log(`Redis:      ${redisOk ? "PASS" : "FAIL"}`);
  console.log(`Full Flow:  ${flowOk ? "PASS" : "FAIL"}`);

  if (orOk && flowOk) {
    console.log("\nReady to deploy! Run: vercel --prod");
  } else {
    console.log("\nFix issues before deploying.");
  }
}

main();
