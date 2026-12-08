#!/usr/bin/env bash
# Usage: bin/contributor-check.sh            report contributor status and next step
#        bin/contributor-check.sh set gusto|external   record the human's answer
set -u

cache="${XDG_CONFIG_HOME:-$HOME/.config}/embedded-react-sdk/contributor-type"

if [[ "${1:-}" == "set" ]]; then
  case "${2:-}" in
    gusto | external)
      if ! mkdir -p "$(dirname "$cache")" || ! printf '%s\n' "$2" >"$cache"; then
        echo "Could not record contributor type: unable to write $cache" >&2
        exit 1
      fi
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

case "$type" in
  gusto)
    echo "CONTRIBUTOR TYPE: gusto. $setup"
    cat <<MSG

If the skill isn't available, search Gusto's internal docs for install instructions for the \`team-embedded-sdk\` plugin. If it can't be installed, follow its \`contributor-setup\` skill by hand from Gusto's internal systems, share internal links with the human in chat only (never in commits, PR text, or files), and don't push or open a PR until a human has reviewed the diff.
MSG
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
