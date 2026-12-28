#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
npm test
npm run build
echo "Static release is in dist/. Publish with your existing GitHub Pages configuration."
