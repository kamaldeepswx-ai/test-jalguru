# JalGuru widget (Superweld)

Deploy: `vercel --prod` (or import this folder in Vercel).
Set env var ANTHROPIC_API_KEY (and optionally ALLOWED_ORIGINS=https://superweld.in,https://www.superweld.in).

WordPress embed (replace YOUR-APP with your Vercel domain):

<div id="chat-bot" data-jalguru-origin="https://YOUR-APP.vercel.app"></div>
<link rel="stylesheet" href="https://YOUR-APP.vercel.app/jalguru.css">
<script defer src="https://YOUR-APP.vercel.app/main.js"></script>
