#!/usr/bin/env bash
set -euo pipefail

base=${1:?usage: check-changeset.sh BASE [HEAD]}
head=${2:-HEAD}

shipped='^(app-nsh/|plugins/|hypr/|hooks/|themes/|assets/|install\.sh$|uninstall\.sh$|mise\.toml$|scripts/aresta-(auto|settings)$|scripts/(package-settings|check-settings|settings-files|build-shaders)\.sh$)'
changeset='^\.changeset/.+\.md$'

files=$(git diff --name-only "$base...$head")
if ! grep -Eq "$shipped" <<<"$files"; then
  echo "No change to what ships in Aresta; no changeset needed."
  exit 0
fi

notes=$(git diff --name-only --diff-filter=ACMR "$base...$head" | grep -E "$changeset" | grep -v '^\.changeset/README\.md$' || true)
if [ -n "$notes" ]; then
  printf 'Changeset found:\n%s\n' "$notes"
  exit 0
fi

echo "This change touches what ships in Aresta but has no changeset:"
grep -E "$shipped" <<<"$files" | sed 's/^/  /'
echo
echo "Run 'npm run changeset' and commit the .changeset/*.md it writes."
echo "If users see no difference, such as a refactor or a test, add the"
echo "no-changeset label to the pull request instead."
exit 1
