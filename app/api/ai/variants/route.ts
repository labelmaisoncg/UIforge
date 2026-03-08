import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

interface VariantResult {
  name: string;
  classes: string;
  description: string;
}

function parseVariant(msg: Anthropic.Message, fallbackName: string, currentClasses: string): VariantResult {
  const raw = (msg.content[0] as { type: string; text: string }).text.trim();
  const cleaned = raw.replace(/```json\n?|```\n?/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    return {
      name: parsed.name ?? fallbackName,
      classes: parsed.classes ?? currentClasses,
      description: parsed.description ?? "Style variant",
    };
  } catch {
    const classMatch = cleaned.match(/"classes"\s*:\s*"([^"]+)"/);
    const descMatch = cleaned.match(/"description"\s*:\s*"([^"]+)"/);
    return {
      name: fallbackName,
      classes: classMatch?.[1] ?? currentClasses,
      description: descMatch?.[1] ?? "Style variant",
    };
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { currentClasses, tagName, context } = await req.json();

  const base = `You are a Tailwind CSS expert. Generate a style variant for a <${tagName ?? "div"}> element.
Current classes: "${currentClasses}"
${context ? `Context: ${context}` : ""}
Rules:
- Return ONLY a single JSON object: {"name":"...","classes":"...","description":"..."}
- Classes must be valid Tailwind v3
- Keep structural/layout classes from original
- Make it look production-ready
- No markdown, no code blocks, just raw JSON`;

  try {
    const [r1, r2, r3] = await Promise.all([
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 200,
        messages: [{ role: "user", content: `${base}\n\nVariant style: Minimal & Clean (subtle, refined, whitespace-focused)` }],
      }),
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 200,
        messages: [{ role: "user", content: `${base}\n\nVariant style: Bold & Vibrant (strong colors, strong shadows, high contrast)` }],
      }),
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 200,
        messages: [{ role: "user", content: `${base}\n\nVariant style: Modern Glass (glassmorphism, backdrop-blur, transparency, subtle borders)` }],
      }),
    ]);

    const variants = [
      parseVariant(r1, "Minimal", currentClasses),
      parseVariant(r2, "Bold", currentClasses),
      parseVariant(r3, "Glass", currentClasses),
    ];

    return NextResponse.json({ variants });
  } catch (err) {
    console.error("AI variants error:", err);
    return NextResponse.json({ error: "Failed to generate variants" }, { status: 500 });
  }
}
