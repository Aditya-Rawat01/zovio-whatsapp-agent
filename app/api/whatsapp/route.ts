import { NextRequest, NextResponse } from "next/server";
import { getConversationHistory, appendToConversation } from "@/lib/context";
import { chatCompletion } from "@/lib/openrouter";

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
const XML_HEADER = { "Content-Type": "text/xml" };

export async function POST(req: NextRequest) {
  try {
    const text = await req.text();
    const params = new URLSearchParams(text);
    const body = params.get("Body")?.trim() ?? "";
    const from = params.get("From") ?? "";

    if (!body || !from) {
      return new NextResponse(EMPTY_TWIML, { status: 200, headers: XML_HEADER });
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

    return new NextResponse(twiml, { status: 200, headers: XML_HEADER });
  } catch (error) {
    console.error("WhatsApp webhook error:", error);
    const errorTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>Sorry, something went wrong. Please try again later.</Message>
</Response>`;
    return new NextResponse(errorTwiml, { status: 200, headers: XML_HEADER });
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
