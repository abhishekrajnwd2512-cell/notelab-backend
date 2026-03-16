export default async function handler(req, res) {
  // Allow requests from any origin (CORS)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { type, text, context, message, imageBase64, youtubeUrl } = req.body;
  const API_KEY = process.env.GEMINI_API_KEY;

  if (!API_KEY) return res.status(500).json({ error: 'API key not configured' });

  const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`;

  try {
    let prompt = '';
    let parts = [];

    if (type === 'summary') {
      prompt = `You are a study assistant. Based on the following study notes, write a clear and concise summary. 
Format it as:
1. A short overview paragraph (2-3 sentences)
2. A bullet list of the 5-7 most important key points
3. A list of key terms and their definitions

Keep language simple and student-friendly.

Notes:
${text}`;
      parts = [{ text: prompt }];

    } else if (type === 'flashcards') {
      prompt = `You are a study assistant. Based on the following study notes, generate 10 high-quality flashcards for active recall.

Return ONLY a JSON array in this exact format, no other text:
[
  {"question": "...", "answer": "..."},
  {"question": "...", "answer": "..."}
]

Make questions specific, clear, and varied (definitions, explanations, comparisons).
Notes:
${text}`;
      parts = [{ text: prompt }];

    } else if (type === 'practice') {
      prompt = `You are a study assistant. Based on the following study notes, generate 8 practice questions a student might see in an exam.

Return ONLY a JSON array in this exact format, no other text:
[
  {"question": "...", "answer": "..."},
  {"question": "...", "answer": "..."}
]

Include a mix of: short answer, fill in the blank, and explain-type questions.
Notes:
${text}`;
      parts = [{ text: prompt }];

    } else if (type === 'studyplan') {
      prompt = `You are a study planner. Create a detailed day-by-day study plan based on this context:
${context}

Return ONLY a JSON array in this exact format, no other text:
[
  {"date": "Day 1 - Mon 17 Mar", "task": "Study: Chapter 1 - Introduction", "type": "study"},
  {"date": "Day 2 - Tue 18 Mar", "task": "Revise: Chapter 1 flashcards", "type": "revise"}
]

Types must be one of: study, revise, test, flashcard, rest
Make it realistic and well-paced. Include revision days, practice test days, and rest days.`;
      parts = [{ text: prompt }];

    } else if (type === 'extract-image') {
      prompt = `Extract and transcribe ALL text from this image exactly as written. Include every word, equation, label, heading, and number you can see. Return only the raw extracted text with no commentary.`;
      parts = [
        { text: prompt },
        { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }
      ];

    } else if (type === 'chat') {
      prompt = `You are a friendly and knowledgeable AI study assistant called "NoteLab AI". 
You are helping a student with their studies.

Student context:
${context}

Answer the student's question clearly, simply, and helpfully. If it's a subject question, explain step by step. Keep responses concise but complete.

Student's question: ${message}`;
      parts = [{ text: prompt }];

    } else if (type === 'youtube') {
      prompt = `You are a study assistant. A student wants to summarise a YouTube lecture.
The video URL is: ${youtubeUrl}

Since I cannot access YouTube directly, please:
1. Acknowledge you cannot fetch the video
2. Ask the student to paste the transcript or key points from the video
3. Offer to summarise once they provide the content

Keep it brief and helpful.`;
      parts = [{ text: prompt }];

    } else {
      return res.status(400).json({ error: 'Unknown type' });
    }

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini error:', data);
      return res.status(500).json({ error: data.error?.message || 'Gemini API error' });
    }

    const result = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return res.status(200).json({ result });

  } catch (err) {
    console.error('Handler error:', err);
    return res.status(500).json({ error: err.message });
  }
}
