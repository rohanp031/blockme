import { GoogleGenerativeAI } from "@google/generative-ai";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "POST only" });
  }

  const { subject, topic } = req.body;

  if (!subject || !topic) {
    return res.status(400).json({ ok: false, error: "Missing inputs" });
  }

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    const prompt = `
You are an expert teacher.
Create two things based on this study input:

SUBJECT: ${subject}
TOPIC: ${topic}

1. A short, clear summary (150-250 words).
2. A 10-question quiz based ONLY on this summary.
   
Rules for MCQs:
- 4 options per question
- Exactly 1 correct answer
- Options must be realistic
- No template repetition 
- No numbering mistakes
- Format as JSON only.

Final expected JSON:
{
  "summary": "...",
  "quiz": [
    {
      "question": "",
      "options": ["A", "B", "C", "D"],
      "answer": "A"
    }
  ]
}
`;

    const response = await model.generateText({ prompt });
    const text = response.response.text();

    return res.status(200).json({ ok: true, data: JSON.parse(text) });

  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message,
    });
  }
}
