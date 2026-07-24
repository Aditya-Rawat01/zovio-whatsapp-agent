import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getConversationHistory, appendToConversation } from "@/lib/context";
import { chatCompletion } from "@/lib/openrouter";

const APP_SECRET = process.env.META_ACCESS_TOKEN ?? "";

function verifySignature(body: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", APP_SECRET).update(body).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

async function sendWhatsAppMessage(to: string, text: string) {
  const phoneId = process.env.META_PHONE_NUMBER_ID;
  const token = process.env.META_ACCESS_TOKEN;

  if (!phoneId || !token) {
    console.log("[whatsapp] Meta credentials not configured, skipping send");
    return;
  }

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${phoneId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    console.error("[whatsapp] Failed to send message:", err);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const body = JSON.parse(rawBody);

  const entry = body.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;

  const msg = value?.messages?.[0];
  if (!msg) {
    return NextResponse.json({ status: "ok" });
  }

  const phone = msg.from;
  const text = msg.text?.body?.trim();

  if (!phone || !text) {
    return NextResponse.json({ status: "ok" });
  }

  const history = await getConversationHistory(phone);
  history.push({ role: "user", content: text });

  const assistantReply = await chatCompletion(history);

  await appendToConversation(phone, [
    { role: "user", content: text },
    { role: "assistant", content: assistantReply },
  ]);

  await sendWhatsAppMessage(phone, assistantReply);

  return NextResponse.json({ status: "ok" });
}
