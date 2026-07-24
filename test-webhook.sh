#!/bin/bash
# Test the WhatsApp webhook locally
# Usage: ./test-webhook.sh [message] [port]

MESSAGE="${1:-Hello, I need help with SEO for my website}"
PORT="${2:-3000}"
URL="http://localhost:${PORT}/api/whatsapp"

echo "Sending test message to: $URL"
echo "Message: $MESSAGE"
echo "---"

RESPONSE=$(curl -s -X POST "$URL" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "Body=${MESSAGE}&From=whatsapp:+1234567890&To=whatsapp:+14155238886")

echo "Response:"
echo "$RESPONSE"
echo "---"

if echo "$RESPONSE" | grep -q "<Message>"; then
  echo "SUCCESS: Got TwiML response with message"
else
  echo "FAILED: No message in response"
fi
