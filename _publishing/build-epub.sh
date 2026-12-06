#!/usr/bin/env bash
# Build the ePub from src/ with Pandoc.
# Usage: _publishing/build.sh epub [output.epub]
set -euo pipefail
cd "$(dirname "$0")"

OUT="${2:-dist/book.epub}"
mkdir -p dist

pandoc \
  --from=markdown-smart-raw_html \
  --to=epub3 \
  --standalone \
  --toc --toc-depth=2 \
  --metadata title="{{BOOK TITLE}}" \
  --metadata author="{{AUTHOR FULL NAME}}" \
  --metadata date="2026" \
  --metadata lang="en-US" \
  --metadata rights="CC BY-NC-SA 4.0" \
  --epub-cover-image=../src/assets/cover.png \
  --css=assets/epub.css \
  --output="$OUT" \
  $(find ../src/frontmatter -maxdepth 1 -name '*.md' | sort) \
  $(find ../src/chapters -mindepth 2 -name '*.md' | sort) \
  $(find ../src/backmatter -maxdepth 1 -name '*.md' | sort)

echo "Built $OUT"