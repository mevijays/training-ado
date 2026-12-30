#!/usr/bin/env bash
# Print the next SemVer version from Git tags (vX.Y.Z) and Conventional Commits.
# Usage: ./next-version.sh [pre-release label]    e.g.  ./next-version.sh beta.42  ->  1.3.0-beta.42
set -euo pipefail

last=$(git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' 2> /dev/null || true)
if [[ -z $last ]]; then
  range=HEAD
  last=v0.0.0
else
  range="$last..HEAD"
fi
IFS=. read -r major minor patch <<< "${last#v}"
messages=$(git log --format='%B' "$range")

if [[ -z $messages ]]; then
  :                                   # nothing new, same version
elif grep -qE '^[a-z]+(\([^)]*\))?!:|^BREAKING[ -]CHANGE:' <<< "$messages"; then
  major=$((major + 1)); minor=0; patch=0
elif grep -qE '^feat(\([^)]*\))?:' <<< "$messages"; then
  minor=$((minor + 1)); patch=0
else
  patch=$((patch + 1))
fi

echo "$major.$minor.$patch${1:+-$1}"
