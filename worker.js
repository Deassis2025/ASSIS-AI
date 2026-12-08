const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://deassis2025.github.io",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = { ...CORS_HEADERS, "Access-Control-Allow-Origin": origin === "https://deassis2025.github.io" ? origin : "null" };
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido." }), { status: 405, headers });
    if (!env.GROQ_API_KEY) return new Response(JSON.stringify({ error: "Configure o segredo GROQ_API_KEY no Cloudflare." }), { status: 500, headers });
    try {
      const body = await request.json();
      const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
      const safeMessages = messages
        .filter(m => ["user", "assistant"].includes(m.role) && typeof m.text === "string")
        .map(m => ({ role: m.role, content: m.text.slice(0, 6000) }));
      if (!safeMessages.length) return new Response(JSON.stringify({ error: "Envie uma mensagem." }), { status: 400, headers });
      const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.GROQ_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          temperature: 0.7,
          max_completion_tokens: 1200,
          messages: [
            { role: "system", content: "Você é ASSIS AI, um assistente prestativo, amigável e inteligente. Responda em português brasileiro por padrão. Explique com clareza, seja honesto sobre incertezas e nunca invente capacidades ou informações." },
            ...safeMessages
          ]
        })
      });
      const data = await upstream.json();
      if (!upstream.ok) return new Response(JSON.stringify({ error: data.error?.message || "O provedor de IA recusou a solicitação." }), { status: upstream.status, headers });
      const reply = data.choices?.[0]?.message?.content;
      if (!reply) return new Response(JSON.stringify({ error: "A IA não retornou texto." }), { status: 502, headers });
      return new Response(JSON.stringify({ reply }), { headers });
    } catch (error) {
      return new Response(JSON.stringify({ error: "Falha ao processar a solicitação." }), { status: 500, headers });
    }
  }
};