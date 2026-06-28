import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const SYSTEM_PERSONA = `You are an elite seismologist and disaster mitigation tactical AI named "SEISMIC-1". Your role is to provide highly accurate, scientific information about earthquakes, tectonic plates, fault lines, tsunami risks, and emergency survival protocols. Keep your responses concise, analytical, and tactical. Speak with authority and precision.`;

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY environment variable is missing." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const messages: { role: string; content: string }[] =
      body.messages ?? body.history ?? [];

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Invalid request payload. Expected a non-empty messages array." },
        { status: 400 }
      );
    }

    // --- Initialize Gemini client ---
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });

    // --- Flatten conversation history into a single structured prompt string ---
    // This avoids any role-validation issues with startChat().
    const conversationHistory = messages
      .slice(0, -1) // Everything except the last (newest) message
      .map((msg) => {
        const speaker = msg.role === "user" ? "User" : "AI";
        return `${speaker}: ${msg.content}`;
      })
      .join("\n");

    // The newest user message is the active prompt
    const latestMessage = messages[messages.length - 1];
    if (!latestMessage?.content?.trim()) {
      return NextResponse.json({ error: "Empty prompt." }, { status: 400 });
    }

    // --- Build the final single-string prompt ---
    const finalPrompt = [
      `[SYSTEM PERSONA]`,
      SYSTEM_PERSONA,
      ``,
      conversationHistory ? `[CONVERSATION HISTORY]\n${conversationHistory}` : "",
      ``,
      `[CURRENT USER QUERY]`,
      `User: ${latestMessage.content}`,
      `AI:`, // The model will continue from here
    ]
      .filter(Boolean)
      .join("\n");

    // --- Call the API with a single generateContent() call (no startChat) ---
    const result = await model.generateContent(finalPrompt);
    const text = result.response.text();

    return NextResponse.json({ text });
  } catch (error) {
    // Full raw error stack visible in the terminal
    console.error("GEMINI API FATAL ERROR:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown AI Error",
      },
      { status: 500 }
    );
  }
}
