# JARVIS — Phase 1 Foundation

A mobile-first JARVIS interface with an animated reactor, chat shell, browser speech-recognition capability, and Express server.

## Requirements
- Node.js 18 or newer
- npm

## Run locally
1. Install dependencies: `npm install`
2. Start: `npm start`
3. Open `http://localhost:3000`

## Deployment
Deploy this repository as a Node.js web service on Render.
- Build command: `npm install`
- Start command: `npm start`

## Environment variables
Do not put real API keys in GitHub or frontend files. Phase 2 will configure `GROQ_API_KEY` and `GROQ_MODEL` in Render's Environment settings. Voice provider variables are reserved for Phase 3.

## Phase status
- Phase 1: interface and server foundation
- Phase 2: Groq chat integration
- Phase 3: configurable speech-to-text and text-to-speech
