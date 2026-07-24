import { SYSTEM_PROMPT } from "./prompts";

interface ChatMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

export async function chatCompletion(
    messages: { role: "user" | "assistant"; content: string }[],
): Promise<string> {
    const payload: ChatMessage[] = [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
        })),
    ];

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: "google/gemma-4-31b-it",
            messages: payload,
        }),
    });

    if (!res.ok) {
        const text = await res.text();
        throw new Error(`OpenRouter error ${res.status}: ${text}`);
    }

    const data = await res.json();
    return data.choices[0].message.content as string;
}
