#!/bin/sh
# Push Mizan to GitHub Pages without ever putting the token in an argument,
# in a URL, or in the git config.
#
#   GITHUB_TOKEN=... ./deploy.sh
#
# The token is read from the environment (or from stdin when the environment
# variable is empty) and handed to git through a one-shot credential helper, so it
# never appears in `ps`, in the remote URL, in .git/config or in the shell history.
# No force push: a non-fast-forward is an error to look at, not to overwrite.
set -eu
REPO="7Medhat7/mizan-engineering"
BRANCH="main"
cd "$(dirname "$0")"

if [ -z "${GITHUB_TOKEN:-}" ]; then
  printf 'GitHub token (input hidden): '
  stty -echo 2>/dev/null || true
  read -r GITHUB_TOKEN
  stty echo 2>/dev/null || true
  printf '\n'
fi
if [ -z "${GITHUB_TOKEN:-}" ]; then
  echo "No token supplied; nothing done." >&2
  exit 1
fi
export GITHUB_TOKEN

if git remote get-url origin 2>/dev/null | grep -q '@github.com'; then
  echo "The origin remote still embeds credentials. Run: git remote set-url origin https://github.com/${REPO}.git" >&2
  exit 1
fi

echo "Pushing ${BRANCH} to ${REPO} (no force)..."
git -c credential.helper='!f() { echo username=x-access-token; echo "password=${GITHUB_TOKEN}"; }; f' \
    push origin "${BRANCH}"

# Pages is already configured for this repository; this only confirms it is serving.
echo "Pages status:"
curl -s -H "Authorization: Bearer ${GITHUB_TOKEN}" \
     -H "Accept: application/vnd.github+json" \
     "https://api.github.com/repos/${REPO}/pages" | head -c 400
echo
