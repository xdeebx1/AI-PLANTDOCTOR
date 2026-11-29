#!/bin/sh
# Usage: KAGGLE_USERNAME=... KAGGLE_KEY=... sh run.sh
set -e
cd "$(dirname "$0")"
sed -i "s#KAGGLE_USERNAME/nabta-finetune#${KAGGLE_USERNAME}/nabta-finetune#" kernel-metadata.json
kaggle kernels push -p .                      # uploads and starts the run on a GPU
while true; do
  s=$(kaggle kernels status ${KAGGLE_USERNAME}/nabta-finetune)
  echo "$s"
  case "$s" in *complete*) break;; *error*|*cancel*|*Error*) echo FAILED; exit 1;; esac
  sleep 120
done
mkdir -p result && kaggle kernels output ${KAGGLE_USERNAME}/nabta-finetune -p result
ls -la result; tail -40 result/*.log 2>/dev/null || true
