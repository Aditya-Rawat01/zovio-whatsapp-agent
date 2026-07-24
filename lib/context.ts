import { redis } from "./redis";

export interface Message {
  role: "user" | "assistant";
  content: string;
}

const MAX_MESSAGES = 10;
const TTL_SECONDS = 86400;

function key(phone: string) {
  return `conv:${phone}`;
}

export async function getConversationHistory(phone: string): Promise<Message[]> {
  const data = await redis.get<Message[]>(key(phone));
  return data ?? [];
}

export async function appendToConversation(
  phone: string,
  messages: Message[]
): Promise<void> {
  const existing = await getConversationHistory(phone);
  const updated = [...existing, ...messages].slice(-MAX_MESSAGES);
  await redis.set(key(phone), updated, { ex: TTL_SECONDS });
}
