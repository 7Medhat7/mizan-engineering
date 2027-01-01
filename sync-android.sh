#!/bin/sh
# One source of truth: the web build at the repository root is copied into the
# Android assets. Run this after any web change, before building the APK.
# `node tests/run-tests.js` fails if the two copies differ, so drift cannot ship.
set -eu
cd "$(dirname "$0")"
A="android/app/src/main/assets"
rm -rf "$A/assets" "$A/data" "$A/vendor" "$A/index.html" "$A/manifest.webmanifest"
cp -r assets data vendor index.html manifest.webmanifest "$A/"
cp vendor/katex/LICENSE "$A/vendor/katex/LICENSE"
echo "Android assets synced from the web build."
