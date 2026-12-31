#!/bin/sh
# Push Mizan to GitHub Pages. Usage: ./deploy.sh <token>
set -e
TOKEN="$1"
REPO="7Medhat7/mizan-engineering"
cd "$(dirname "$0")"
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${TOKEN}@github.com/${REPO}.git"
git branch -M main
git push -u origin main --force
echo "pushed"
curl -s -X POST -H "Authorization: Bearer ${TOKEN}" -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/${REPO}/pages" \
  -d '{"source":{"branch":"main","path":"/"}}' | head -c 400
echo
curl -s -X PUT -H "Authorization: Bearer ${TOKEN}" -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/${REPO}/pages" \
  -d '{"source":{"branch":"main","path":"/"}}' | head -c 300
echo
curl -s -H "Authorization: Bearer ${TOKEN}" "https://api.github.com/repos/${REPO}/pages" | head -c 400
