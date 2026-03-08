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

  const { currentClasses, tagName, context } = await req.json();

  if (!currentClasses && !tagName) {
    return NextResponse.json({ error: "Missing element information" }, { status: 400 });
  }

  const prompt = `You are a world-class UI/UX designer and Tailwind CSS v3 expert with deep knowledge of modern design systems.

Improve the Tailwind CSS classes for a <${tagName ?? "div"}> element to make it look production-ready and visually stunning.

Current classes: "${currentClasses}"
${context ? `Component context: ${context}` : ""}

Design principles to apply:
1. Modern micro-interactions: smooth transitions (transition-all duration-200), hover/focus states
2. Refined spacing: proper padding/margin hierarchy, consistent rhythm
3. Visual depth: subtle shadows, appropriate borders, backdrop effects where suitable
4. Color harmony: proper contrast ratios, cohesive color palette
5. Typography: proper font weights, sizes, and line heights for readability
6. Accessibility: ensure contrast, focus rings for interactive elements

Rules:
- ONLY return the improved Tailwind class string — no explanations, no JSX, no code blocks, no quotes
- Keep ALL functional classes (layout, positioning, display)
- Upgrade visual classes only
- Use Tailwind v3 utilities only
- Return EXACTLY one line with space-separated classes

Improved classes:`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 300,
      messages: [{ role: "user", content: prompt }],
    });

    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");

    const improvedClasses = content.text
      .trim()
      .split("\n")[0] // take only the first line
      .replace(/^["'`]|["'`]$/g, "")
      .replace(/^className=["']|["']$/g, "")
      .trim();

    const oldCount = currentClasses.split(" ").filter(Boolean).length;
    const newCount = improvedClasses.split(" ").filter(Boolean).length;
    const explanation = `Enhanced <${tagName ?? "element"}> with improved transitions, spacing, and visual polish (${oldCount} → ${newCount} classes).`;

    return NextResponse.json({ improvedClasses, explanation });
  } catch (err) {
    console.error("AI improve error:", err);
    return NextResponse.json({ error: "AI improvement failed" }, { status: 500 });
  }
}
