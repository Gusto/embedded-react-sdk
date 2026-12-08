#!/usr/bin/env bash
# Usage: bin/contributor-check.sh            report contributor status and next step
#        bin/contributor-check.sh set gusto|external   record the human's answer
set -u

cache="${XDG_CONFIG_HOME:-$HOME/.config}/embedded-react-sdk/contributor-type"

if [[ "${1:-}" == "set" ]]; then
  case "${2:-}" in
    gusto | external)
      mkdir -p "$(dirname "$cache")"
      echo "$2" >"$cache"
      echo "Recorded contributor type: $2. This is remembered across sessions and repo clones."
      ;;
    *)
      echo "Usage: bin/contributor-check.sh set gusto|external" >&2
      exit 1
      ;;
  esac
  exit 0
fi

setup='Run the contributor-setup skill from the team-embedded-sdk plugin before writing code, commits, PR text, or any other content for this repo. If the skill is not available, follow any further instructions below; if there are none, stop immediately and ask the human for help.'

email="$(git config user.email 2>/dev/null)"
type=""
if [[ "$email" == *@gusto.com ]]; then
  type="gusto"
elif [[ -f "$cache" ]]; then
  type="$(<"$cache")"
fi

plugin_missing() {
  local claude="$HOME/.claude/plugins/installed_plugins.json" known=0 found=0
  if [[ -f "$claude" ]]; then
    known=1
    grep -q '"team-embedded-sdk@' "$claude" && found=1
  fi
  if [[ -d "$HOME/.codex/plugins" ]]; then
    known=1
    [[ -n "$(find "$HOME/.codex/plugins" -maxdepth 4 -name 'team-embedded-sdk*' 2>/dev/null | head -1)" ]] && found=1
  fi
  [[ $known -eq 1 && $found -eq 0 ]]
}

case "$type" in
  gusto)
    echo "CONTRIBUTOR TYPE: gusto. $setup"
    if plugin_missing; then
      cat <<MSG

The team-embedded-sdk plugin does not appear to be installed. Search Gusto's internal docs for install instructions for the \`team-embedded-sdk\` plugin and install it.
If the plugin can't be installed, find the \`team-embedded-sdk\` plugin definition in Gusto's internal systems and follow its \`contributor-setup\` skill by hand. Share any internal links with the human in chat only, never in commits, PR text, or files. Don't push or open a PR until a human has reviewed the diff.
MSG
    fi
    ;;
  external)
    echo "CONTRIBUTOR TYPE: external. No further setup needed."
    ;;
  *)
    cat <<MSG
STOP. CONTRIBUTOR TYPE UNKNOWN. Do not start the task yet.
Ask the human: "Are you contributing on behalf of Gusto, or as an external contributor?"
- Gusto: run \`bin/contributor-check.sh set gusto\`, then run \`bin/contributor-check.sh\` again and follow its output.
- External: run \`bin/contributor-check.sh set external\`.
The answer is saved, so they are only asked once.
MSG
    ;;
esac
