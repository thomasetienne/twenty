#!/usr/bin/env bash
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP="$HOME/Applications/Bureau Company OS.app"
STAGING="$(mktemp -d)"
trap 'rm -rf -- "$STAGING"' EXIT
BUNDLE="$STAGING/Bureau Company OS.app"
mkdir -p "$BUNDLE/Contents/MacOS" "$HOME/Applications"
cp "$SOURCE/Info.plist" "$BUNDLE/Contents/Info.plist"
plutil -lint "$BUNDLE/Contents/Info.plist"
xcrun swiftc -O "$SOURCE/OfficeLauncher.swift" -o "$BUNDLE/Contents/MacOS/CompanyOSOffice"
codesign --force --sign - "$BUNDLE"
"$BUNDLE/Contents/MacOS/CompanyOSOffice" --check-url companyos-office://chat/prospection
ditto "$BUNDLE" "$APP"
codesign --verify "$APP"
REGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
"$REGISTER" -f "$APP"
echo "Lanceur enregistré dans $APP"
