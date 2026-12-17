#!/bin/sh
# 推送到 GitHub。
#
# 为什么要这个脚本：Apple Git 2.50.1 在 HTTP/2 下，POST /git-receive-pack 不会
# 带上前一次 GET 认证过的 Authorization 头，GitHub 直接回 401，于是 push 报
# "RPC failed; HTTP 401"。这里在 push 时显式挂一个 Authorization 头，
# 让认证在每个请求上都成立。
#
# 用法：scripts/git-push.sh [远端] [分支]
set -eu

cd "$(dirname "$0")/.."

remote="${1:-origin}"
branch="${2:-$(git rev-parse --abbrev-ref HEAD)}"

token="$(
  printf 'protocol=https\nhost=github.com\n\n' |
    /opt/homebrew/bin/gh auth git-credential get 2>/dev/null |
    sed -n 's/^password=//p'
)"

if [ -z "$token" ]; then
  echo "取不到 GitHub 凭据：请先运行 gh auth login" >&2
  exit 1
fi

auth="$(printf 'oauth2:%s' "$token" | base64)"

git -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $auth" \
    push "$remote" "$branch"

echo
echo "Pushed $remote/$branch. Verify with: git ls-remote $remote $branch"