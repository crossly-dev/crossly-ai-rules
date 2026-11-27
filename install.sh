#!/bin/sh
# Crossly AI rules installer: copies the rule file(s) for your coding agent into the
# current project, keeping each file's path. Dependency-free POSIX sh (cp/mkdir only).
#
#   ./install.sh cursor          one agent
#   ./install.sh cursor zed      several
#   ./install.sh all             every agent
#   ./install.sh                 auto-detect from markers in the project (.cursor/, .github/, ...), else AGENTS.md
#
# Existing files are never overwritten unless you pass --force.
set -eu

SRC_DIR=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
DEST=$(pwd)
FORCE=0
AGENTS="agents codex cursor github-copilot windsurf cline roo gemini zed aider junie"

usage() {
  cat <<EOF
Crossly AI rules installer

Usage: ./install.sh [--force] [agent ...|all]

  agents          -> AGENTS.md            (Codex, OpenCode, Jules, Amp, Zed, Cursor, Copilot coding agent, ...)
  codex           -> AGENTS.md
  cursor          -> .cursor/rules/crossly.mdc
  github-copilot  -> .github/copilot-instructions.md
  windsurf        -> .windsurf/rules/crossly.md
  cline           -> .clinerules/crossly.md
  roo             -> .roo/rules/crossly.md
  gemini          -> GEMINI.md
  zed             -> .rules
  aider           -> CONVENTIONS.md  (then: aider --read CONVENTIONS.md)
  junie           -> .junie/guidelines.md
  all             every file above
EOF
}

copy() { # copy <source path relative to repo> <destination path relative to project>
  src="$SRC_DIR/$1"
  dst="$DEST/$2"
  if [ -e "$dst" ] && [ "$FORCE" -ne 1 ]; then
    echo "  skip  $2 (exists; --force to overwrite, or merge $1 by hand)"
    return 0
  fi
  mkdir -p "$(dirname -- "$dst")"
  cp "$src" "$dst"
  echo "  wrote $2"
}

install_one() {
  case "$1" in
    agents|codex)   copy AGENTS.md AGENTS.md ;;
    cursor)         copy harnesses/cursor/.cursor/rules/crossly.mdc .cursor/rules/crossly.mdc ;;
    github-copilot|copilot) copy harnesses/github-copilot/.github/copilot-instructions.md .github/copilot-instructions.md ;;
    windsurf)       copy harnesses/windsurf/.windsurf/rules/crossly.md .windsurf/rules/crossly.md ;;
    cline)          copy harnesses/cline/.clinerules/crossly.md .clinerules/crossly.md ;;
    roo)            copy harnesses/roo/.roo/rules/crossly.md .roo/rules/crossly.md ;;
    gemini)         copy harnesses/gemini/GEMINI.md GEMINI.md ;;
    zed)            copy harnesses/zed/.rules .rules ;;
    aider)          copy harnesses/aider/CONVENTIONS.md CONVENTIONS.md ;;
    junie)          copy harnesses/junie/.junie/guidelines.md .junie/guidelines.md ;;
    *) echo "unknown agent: $1" >&2; usage >&2; exit 2 ;;
  esac
}

detect() {
  found=""
  [ -d "$DEST/.cursor" ] && found="$found cursor"
  [ -d "$DEST/.github" ] && found="$found github-copilot"
  [ -d "$DEST/.windsurf" ] && found="$found windsurf"
  [ -d "$DEST/.clinerules" ] && found="$found cline"
  [ -d "$DEST/.roo" ] && found="$found roo"
  [ -d "$DEST/.gemini" ] || [ -f "$DEST/GEMINI.md" ] && found="$found gemini"
  [ -f "$DEST/.aider.conf.yml" ] && found="$found aider"
  [ -d "$DEST/.junie" ] && found="$found junie"
  echo "agents$found"
}

ARGS=""
for a in "$@"; do
  case "$a" in
    -h|--help) usage; exit 0 ;;
    --force) FORCE=1 ;;
    all) ARGS="$AGENTS" ;;
    *) ARGS="$ARGS $a" ;;
  esac
done
[ -z "$(echo "$ARGS" | tr -d ' ')" ] && ARGS=$(detect)

echo "Installing Crossly rules into $DEST"
seen=" "
for a in $ARGS; do
  key=$a
  [ "$a" = codex ] && key=agents
  case "$seen" in *" $key "*) continue ;; esac
  seen="$seen$key "
  install_one "$a"
done
echo "Done. Source of truth: https://github.com/crossly-dev/crossly-ai-rules"
