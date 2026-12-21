#!/usr/bin/env bash
# Behavior tests for the Claude Code gh api guard hook.
# Reads allow, writes ask, destructive calls deny; anything the hook cannot
# vouch for as a whole gets no decision so normal permission rules apply.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
HOOK="$REPO_DIR/.agents/hooks/gh-api-guard.py"
FAILURES=0

decision_for() {
    local command="$1"
    shift
    local input output
    input="$(jq -n --arg cmd "$command" '{hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: {command: $cmd}}')"
    output="$(printf '%s' "$input" | python3 "$HOOK" "$@")"
    if [[ -z "$output" ]]; then
        printf 'none'
    else
        printf '%s' "$output" | jq -r '.hookSpecificOutput.permissionDecision'
    fi
}

expect() {
    local expected="$1"
    local command="$2"
    shift 2
    local actual
    actual="$(decision_for "$command" "$@")"
    if [[ "$actual" != "$expected" ]]; then
        echo "FAIL: expected $expected, got $actual for: $command" >&2
        FAILURES=$((FAILURES + 1))
    fi
}

# Reads run without a prompt.
expect allow 'gh api repos/o/r/pulls'
expect allow 'gh api -X GET repos/o/r/issues -f state=open'
expect allow 'gh api --method=GET repos/o/r --jq .name'
expect allow 'rtk gh api repos/o/r'
expect allow "gh api graphql -f query='query{viewer{login}}'"
expect allow "gh api graphql -f query='{ viewer { login } }' --jq '.data'"
expect allow 'gh api repos/o/r | jq .name'

# The command from the reported prompt: GraphQL reads plus echo and a for loop.
expect allow "gh api graphql -f query='query{search(query:\"repo:o/r is:issue\",type:ISSUE,first:60){issueCount}}' --jq '.data.search.issueCount'; echo ----; for c in 6185 6155; do gh api graphql -f query=\"query{repository(owner:\\\"o\\\",name:\\\"r\\\"){issue(number:\$c){number}}}\" --jq '.data'; done"

# Writes ask, like git push.
expect ask 'gh api repos/o/r/issues -f title=bug'
expect ask 'gh api -X POST repos/o/r/issues'
expect ask 'gh api repos/o/r --method PATCH -f name=x'
expect ask 'gh api -XPUT repos/o/r/topics'
expect ask "gh api graphql -f query='mutation{addStar(input:{starrableId:\"x\"}){clientMutationId}}'"
expect ask 'gh api graphql -F query=@mutation.graphql'
expect ask 'gh api repos/o/r --input body.json'
expect ask 'gh api "repos/o/r/$(cat target)"'

# Destructive calls are denied, like git push --force.
expect deny 'gh api -X DELETE repos/o/r'
expect deny 'gh api repos/o/r/git/refs/heads/main --method delete'
expect deny 'gh api -X GET repos/o/r -X DELETE'
expect deny 'gh api -X PATCH repos/o/r/git/refs/heads/main -F force=true -f sha=abc'
expect deny 'gh api repos/o/r/pulls; gh api -X DELETE repos/o/r'

# Reads mixed with commands the guard cannot vouch for get no decision.
expect none 'gh api repos/o/r && rm -rf build'
expect none 'gh api repos/o/r > out.json'
expect none 'gh api repos/o/r; head ~/.ssh/config'
expect none "gh api repos/o/r | grep -f $REPO_DIR/Makefile"
expect none 'git status'
expect none 'echo gh api -X DELETE repos/o/r'

# Unparseable input with gh api asks instead of guessing.
expect ask "gh api repos/o/r -f title='unterminated"

# Codex mode: Codex PreToolUse hooks only honor deny, so the guard only denies.
# It closes what Codex prefix rules cannot see: destructive flags placed later.
expect deny 'gh api repos/o/r -X DELETE' --codex
expect deny 'gh api repos/o/r/git/refs/heads/main -X PATCH -F force=true' --codex
expect deny 'git push origin main --force' --codex
expect deny 'rtk git push origin main -f' --codex
expect deny 'git status && git push origin --force-with-lease=main:abc' --codex
expect none 'gh api repos/o/r' --codex
expect none 'gh api -X POST repos/o/r/issues' --codex
expect none 'git push origin main' --codex
expect none 'echo git push --force' --codex

if [[ "$FAILURES" -gt 0 ]]; then
    echo "$FAILURES gh api guard case(s) failed" >&2
    exit 1
fi
echo "gh api guard: all cases passed"
