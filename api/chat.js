// api/chat.js
import fetch from 'node-fetch';

export default async function handler(req, res) {
  // 1. Handle CORS so your extension can talk to this script
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  const { code, message, context } = req.body;

  try {
    // 2. Exchange the temporary 'code' from the extension for a real GitHub Access Token
    // You must set these variables in your Vercel Dashboard
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code: code
      })
    });

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      return res.status(401).json({ error: "Failed to authenticate with GitHub" });
    }

    // 3. Call the GitHub Models API (The Free AI part)
    // This uses the user's own GitHub permission to get a GPT-4o response
    const aiResponse = await fetch("https://models.inference.ai.azure.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: `You are a helpful assistant. User's current screen text: ${context}` },
          { role: "user", content: message }
        ],
        model: "gpt-4o",
        max_tokens: 1000
      })
    });

    const aiData = await aiResponse.json();
    
    // 4. Send the AI's answer back to the Chrome Extension sidebar
    return res.status(200).json({ 
      reply: aiData.choices[0].message.content 
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
}