#!/bin/sh
# Report a stopped skill run to a person.
#
# usage: scripts/notify.sh <skill> <step> <reason> <done> [mention]
#
# Always appends one JSON line to .agent-alerts/alerts.jsonl and prints it.
# If SLACK_WEBHOOK_URL is set, also posts the alert to Slack. Set it in the environment Hermes
# runs in, not in the command, so the URL does not end up in the transcript.
# mention defaults to $ONCALL_MENTION, then to @oncall.
set -eu
cd "$(dirname "$0")/.."

if [ "$#" -lt 4 ]; then
  echo "usage: scripts/notify.sh <skill> <step> <reason> <done> [mention]" >&2
  exit 1
fi

skill="$1"
step="$2"
reason="$3"
done_="$4"
mention="${5:-${ONCALL_MENTION:-@oncall}}"

mkdir -p .agent-alerts

line=$(node -e '
  const [skill, step, reason, done, mention] = process.argv.slice(1);
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), skill, step, reason, done, mention }));
' "$skill" "$step" "$reason" "$done_" "$mention")

echo "$line" >> .agent-alerts/alerts.jsonl
echo "ALERT $line"

if [ -n "${SLACK_WEBHOOK_URL:-}" ]; then
  payload=$(node -e '
    const a = JSON.parse(process.argv[1]);
    const text = `:rotating_light: *${a.skill}* stopped at *${a.step}*\n` +
      `Reason: ${a.reason}\nDone: ${a.done}\ncc ${a.mention}`;
    process.stdout.write(JSON.stringify({ text }));
  ' "$line")
  if curl -sf -X POST -H 'content-type: application/json' --data "$payload" "$SLACK_WEBHOOK_URL" >/dev/null; then
    echo "posted to slack"
  else
    echo "slack post failed; the alert is in .agent-alerts/alerts.jsonl" >&2
  fi
fi
