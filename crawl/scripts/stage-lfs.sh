#!/usr/bin/env bash
# stage-lfs.sh — route large binary assets under crawl/assets/ through Git LFS.
# Threshold defaults to 1 MiB; override with LFS_THRESHOLD_BYTES.
# Exact per-file patterns are appended to .gitattributes for files above the threshold
# (small binaries and text assets stay normal git blobs).
set -euo pipefail

threshold_bytes="${LFS_THRESHOLD_BYTES:-1048576}"

if ! command -v git-lfs >/dev/null 2>&1; then
  echo "[lfs] git-lfs is not installed; leaving crawl assets as regular git blobs"
  exit 0
fi

if [ ! -d crawl/assets ]; then
  echo "[lfs] crawl/assets not found; nothing to stage"
  exit 0
fi

git lfs install --local >/dev/null

staged=0
skipped_already=0
while IFS= read -r -d '' f; do
  size=$(stat -c %s "$f")
  if [ "$size" -le "$threshold_bytes" ]; then continue; fi
  ext="${f##*.}"
  ext="${ext,,}"
  case "$ext" in
    png|jpg|jpeg|gif|webp|avif|ico|woff|woff2|ttf|otf|eot|pdf|mp4|webm|mov|zip|gz|wasm) ;;
    *) continue ;;
  esac
  # Already a pointer in the working tree (unchanged LFS asset checked out unsmudged)?
  if head -c 80 "$f" | grep -q 'git-lfs.github.com/spec'; then continue; fi
  # Already matched by an LFS pattern in .gitattributes?
  if git check-attr filter -- "$f" | grep -q 'filter: lfs$'; then skipped_already=$((skipped_already+1)); continue; fi
  git lfs track --filename "$f" >/dev/null
  git rm --cached -q -- "$f" >/dev/null 2>&1 || true
  git add -- "$f"
  staged=$((staged+1))
done < <(find crawl/assets -type f -print0)

if [ -f .gitattributes ]; then git add .gitattributes; fi
echo "[lfs] staged $staged large binary file(s) through Git LFS (threshold ${threshold_bytes} bytes; already-tracked $skipped_already)"
