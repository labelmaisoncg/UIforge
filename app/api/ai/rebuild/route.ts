import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { description, currentClasses, tagName, context } = await req.json();

  const prompt = `You are a Tailwind CSS expert building production SaaS UIs.

Task: Generate Tailwind CSS classes for a <${tagName ?? "div"}> element based on this description:
"${description}"

${currentClasses ? `Current classes to improve upon: "${currentClasses}"` : ""}
${context ? `Component context: ${context}` : ""}

Rules:
1. Return ONLY a valid Tailwind class string — no JSX, no code blocks, no explanations
2. Use modern Tailwind v3 classes
3. Include responsive classes where appropriate (sm: md: lg:)
4. Include interaction states where appropriate (hover: focus: transition)
5. Make it look polished and production-ready
6. Preserve any layout/structural classes from current classes if they exist

Return format: just the class string, nothing else.

Classes:`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 300,
      messages: [{ role: "user", content: prompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");

    const classes = content.text
      .trim()
      .replace(/^["'`]|["'`]$/g, "")
      .replace(/^className=["']|["']$/g, "")
      .trim();

    return NextResponse.json({ classes });
  } catch (err) {
    console.error("AI rebuild error:", err);
    return NextResponse.json({ error: "AI rebuild failed" }, { status: 500 });
  }
}
