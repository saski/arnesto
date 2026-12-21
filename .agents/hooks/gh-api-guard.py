#!/usr/bin/env python3
"""PreToolUse guard for `gh api`, mirroring the git criterion.

Reads (GET, GraphQL queries) allow, writes (POST/PATCH/PUT, GraphQL
mutations) ask, destructive calls (DELETE, force=true) deny. An allow is
emitted only when every command in the Bash call is a gh api read or a
harmless helper, because a hook allow covers the whole call. Otherwise the
hook stays silent and the normal permission rules decide.

With --codex it only denies, because Codex PreToolUse hooks honor nothing
else: gh api DELETE or force=true, and git push with a force flag, anywhere
in the call. Codex execpolicy rules handle allow and prompt.
"""

import json
import os
import re
import shlex
import sys

SEPARATORS = {";", "&&", "||", "|", "&", "\n", "(", ")", ";;", "|&"}
REDIRECTS = {">", ">>", "<", "<<", ">&", "<&", "&>", "&>>", ">|"}
KEYWORDS = {"do", "then", "else", "elif", "{", "}", "!", "time"}
LOOP_HEADERS = {"for", "while", "until", "if", "case"}
SAFE_HELPERS = {
    "echo", "printf", "jq", "head", "tail", "wc", "sort", "uniq",
    "grep", "true", "done", "fi", "esac", "column", "tr", "cut",
}
VALUE_FLAGS = {
    "-X", "--method", "-f", "--raw-field", "-F", "--field", "-H", "--header",
    "--input", "-q", "--jq", "-t", "--template", "--cache", "--hostname",
    "-p", "--preview",
}
FIELD_FLAGS = {"-f", "--raw-field", "-F", "--field"}
RANK = {"allow": 0, "ask": 1, "deny": 2}


def split_segments(command):
    lexer = shlex.shlex(
        command.replace("\\\n", " "), posix=True, punctuation_chars=";&|()<>\n"
    )
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    segments, current = [], []
    for token in lexer:
        if token in SEPARATORS:
            if current:
                segments.append(current)
            current = []
        else:
            current.append(token)
    if current:
        segments.append(current)
    return segments


def strip_prefix(segment):
    words = list(segment)
    while words and (words[0] in KEYWORDS or re.match(r"^[A-Za-z_]\w*=", words[0])):
        words.pop(0)
    if words[:1] == ["rtk"]:
        words.pop(0)
    return words


def flag_value(args, i):
    """Return (flag, value, next_index) for a value flag at args[i]."""
    arg = args[i]
    if "=" in arg and arg.startswith("--"):
        flag, value = arg.split("=", 1)
        return flag, value, i + 1
    if arg in VALUE_FLAGS:
        value = args[i + 1] if i + 1 < len(args) else ""
        return arg, value, i + 2
    for short in ("-X", "-f", "-F", "-H", "-q", "-t", "-p"):
        if arg.startswith(short) and len(arg) > 2:
            return short, arg[2:], i + 1
    return None, None, i + 1


def classify_gh_api(args):
    method, endpoint, fields, has_input = None, None, [], False
    i = 0
    while i < len(args):
        arg = args[i]
        if arg.startswith("-"):
            flag, value, i = flag_value(args, i)
            if flag in ("-X", "--method"):
                method = value.upper()
            elif flag in FIELD_FLAGS:
                fields.append(value)
            elif flag == "--input":
                has_input = True
            continue
        if endpoint is None:
            endpoint = arg
        i += 1

    if method == "DELETE":
        return "deny"
    for field in fields:
        key, _, value = field.partition("=")
        if key == "force" and value.lower() in ("true", "1"):
            return "deny"
    if any("$(" in a or "`" in a for a in args):
        return "ask"

    if endpoint == "graphql":
        queries = [f.partition("=")[2] for f in fields if f.startswith("query=")]
        if has_input or not queries:
            return "ask"
        for query in queries:
            if query.startswith("@") or re.search(r"\b(mutation|subscription)\b", query):
                return "ask"
        return "allow"

    effective = method or ("POST" if fields or has_input else "GET")
    return "allow" if effective in ("GET", "HEAD") else "ask"


def reads_files(words, cwd):
    """True when a helper names a path-shaped or existing file it could read."""
    if words[0] in ("echo", "printf", "true"):
        return False
    for word in words[1:]:
        if word.startswith("-"):
            continue
        if word.startswith(("~", "/", "./", "../")):
            return True
        path = os.path.expanduser(word)
        if os.path.exists(path if os.path.isabs(path) else os.path.join(cwd, path)):
            return True
    return False


def is_force_push(words):
    if words[:2] != ["git", "push"]:
        return False
    return any(w == "-f" or w.startswith("--force") for w in words[2:])


def decide_codex(command):
    if not re.search(r"\b(gh\s+api|git\s+push)\b", command):
        return None
    try:
        segments = split_segments(command)
    except ValueError:
        return None
    for segment in segments:
        words = strip_prefix(segment)
        if words[:2] == ["gh", "api"] and classify_gh_api(words[2:]) == "deny":
            return "deny"
        if is_force_push(words):
            return "deny"
    return None


def decide(command, cwd="."):
    if not re.search(r"\bgh\s+api\b", command):
        return None
    try:
        segments = split_segments(command)
    except ValueError:
        return "ask"

    decision, found, everything_safe = "allow", False, True
    for segment in segments:
        if any(t in REDIRECTS for t in segment):
            everything_safe = False
        words = strip_prefix(segment)
        if words[:2] == ["gh", "api"]:
            found = True
            verdict = classify_gh_api(words[2:])
            if RANK[verdict] > RANK[decision]:
                decision = verdict
            continue
        if not words:
            continue
        if words[0] in LOOP_HEADERS or words[0] in SAFE_HELPERS:
            if any("$(" in w or "`" in w for w in words) or reads_files(words, cwd):
                everything_safe = False
            continue
        everything_safe = False

    if not found:
        return None
    if decision == "allow" and not everything_safe:
        return None
    return decision


def main():
    try:
        payload = json.load(sys.stdin)
    except ValueError:
        return
    codex = "--codex" in sys.argv[1:]
    if not codex and payload.get("tool_name") != "Bash":
        return
    command = (payload.get("tool_input") or {}).get("command") or ""
    if isinstance(command, list):
        command = shlex.join(str(part) for part in command)
    if codex:
        decision = decide_codex(command)
    else:
        decision = decide(command, payload.get("cwd") or os.getcwd())
    if decision is None:
        return
    reasons = {
        "allow": "gh api read-only call",
        "ask": "gh api call may change GitHub state",
        "deny": "destructive GitHub change (gh api DELETE, force=true, or git push --force)",
    }
    json.dump(
        {
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": decision,
                "permissionDecisionReason": reasons[decision],
            }
        },
        sys.stdout,
    )


if __name__ == "__main__":
    main()
