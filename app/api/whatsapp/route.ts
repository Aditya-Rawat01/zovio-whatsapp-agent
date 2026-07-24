import { NextRequest, NextResponse } from "next/server";
import { getConversationHistory, appendToConversation } from "@/lib/context";
import { chatCompletion } from "@/lib/openrouter";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const body = formData.get("Body")?.toString().trim() ?? "";
  const from = formData.get("From")?.toString() ?? "";

  if (!body || !from) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
      { status: 200, headers: { "Content-Type": "text/xml" } }
    );
  }

  const phone = from.replace("whatsapp:", "");

  const history = await getConversationHistory(phone);
  history.push({ role: "user", content: body });

  const assistantReply = await chatCompletion(history);

  await appendToConversation(phone, [
    { role: "user", content: body },
    { role: "assistant", content: assistantReply },
  ]);

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(assistantReply)}</Message>
</Response>`;

  return new NextResponse(twiml, {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  });
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
