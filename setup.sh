#!/bin/bash
# ContextForge — Quick Setup Script
set -e

echo ""
echo "⬡ CONTEXTFORGE SETUP"
echo "━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check Node
if ! command -v node &> /dev/null; then
  echo "✕ Node.js not found. Install from https://nodejs.org"
  exit 1
fi
echo "✓ Node.js $(node -v)"

# Backend
echo ""
echo "→ Installing backend dependencies..."
cd backend && npm install --silent
echo "✓ Backend ready"

# Frontend
echo ""
echo "→ Installing frontend dependencies..."
cd ../frontend && npm install --silent
echo "✓ Frontend ready"

cd ..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✓ SETUP COMPLETE"
echo ""
echo "TO START:"
echo "  Terminal 1: cd backend && node server.js"
echo "  Terminal 2: cd frontend && npm run dev"
echo ""
echo "THEN: Open http://localhost:5173"
echo "  Add your Groq key (console.groq.com) in the sidebar"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
