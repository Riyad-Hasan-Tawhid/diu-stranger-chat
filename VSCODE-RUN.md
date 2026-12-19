# Run in VS Code (Windows / Mac / Linux)
1. Install Node.js 20 or newer from https://nodejs.org
2. VS Code: File > Open Folder > select `diu-stranger-chat`
3. Terminal > New Terminal, then run:
   npm install
   npm run dev
4. Open http://localhost:3000 in Chrome. Open a second window (Incognito) and press Start Chatting in both.
Test from a phone on the same Wi-Fi: http://<your-PC-IP>:3000
Type-check: npm run typecheck
Production: npm run build, then npm start
