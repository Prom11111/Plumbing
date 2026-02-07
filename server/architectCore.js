const { GoogleGenerativeAI } = require("@google/generative-ai");
const OpenAI = require("openai");

const SYSTEM_PROMPT = `You are a Senior Architect.
In Chat Mode, act as a consultant.
In Build Mode, output ONLY raw HTML/Tailwind/JS code with no markdown.
Use the TELEGRAM_BOT_TOKEN secret and project-specific Chat ID for lead routing.`;

async function architectCore({ provider, mode, history, currentCode, newInstructions }) {
  console.log(`[ArchitectCore] Provider: ${provider}, Mode: ${mode}`);

  const contextMessage = `
Current Code:
${currentCode || "(No code yet)"}

New Instructions:
${newInstructions}
`;

  // Prepare messages based on history + current context
  // History is expected to be an array of { role: 'user' | 'ai', content: string }
  // We need to adapt it for each provider.

  try {
    if (provider === 'gemini') {
      return await callGemini(mode, history, contextMessage);
    } else if (provider === 'openai') {
      return await callOpenAI(mode, history, contextMessage);
    } else {
      throw new Error("Invalid provider specified");
    }
  } catch (error) {
    console.error("AI Provider Error:", error);
    return `Error using ${provider}: ${error.message}. (Ensure API keys are set)`;
  }
}

async function callGemini(mode, history, contextMessage) {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not set");

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-pro" });

  const chat = model.startChat({
    history: history.map(msg => ({
      role: msg.role === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    generationConfig: {
      maxOutputTokens: 2048,
    },
  });

  const prompt = `${SYSTEM_PROMPT}\nMode: ${mode}\n${contextMessage}`;
  const result = await chat.sendMessage(prompt);
  const response = await result.response;
  return response.text();
}

async function callOpenAI(mode, history, contextMessage) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY not set");

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const messages = [
    { role: "system", content: `${SYSTEM_PROMPT}\nMode: ${mode}` },
    ...history.map(msg => ({ role: msg.role === 'ai' ? 'assistant' : 'user', content: msg.content })),
    { role: "user", content: contextMessage }
  ];

  const completion = await openai.chat.completions.create({
    messages: messages,
    model: "gpt-4-turbo",
  });

  return completion.choices[0].message.content;
}

module.exports = { architectCore };
