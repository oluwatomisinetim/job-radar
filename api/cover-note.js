// Vercel serverless function: POST /api/cover-note
// Keeps your Anthropic API key server-side. Set ANTHROPIC_API_KEY in
// Vercel → Project Settings → Environment Variables (never commit it to git).

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST" });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY. Set it in Vercel project settings." });
  }

  const { resume, job } = req.body || {};
  if (!resume || !job) {
    return res.status(400).json({ error: "Missing resume or job in request body." });
  }

  const prompt = `You are helping a job seeker evaluate fit and draft a short tailored cover note for a specific job. Be honest and concrete — do not oversell.

CANDIDATE BACKGROUND:
${resume}

JOB:
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}
Tags: ${(job.tags || []).join(", ")}
Description: ${job.description}

Respond with ONLY valid JSON, no markdown fences, no preamble, in this exact shape:
{"match_score": <integer 0-100>, "why": "<one or two sentences on fit, candid about gaps if relevant>", "cover_note": "<a tailored 120-180 word cover note in the candidate's voice, specific to this role, no generic filler>"}`;

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(502).json({ error: `Anthropic API error: ${text.slice(0, 300)}` });
    }

    const data = await response.json();
    const text = (data.content || [])
      .map((b) => b.text || "")
      .join("\n")
      .trim();
    const clean = text.replace(/^```json|```$/g, "").trim();

    let parsed;
    try {
      parsed = JSON.parse(clean);
    } catch {
      parsed = { match_score: null, why: "", cover_note: text };
    }

    return res.status(200).json(parsed);
  } catch (e) {
    return res.status(500).json({ error: "Request to Anthropic failed. Try again." });
  }
}
