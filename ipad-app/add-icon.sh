#!/bin/sh
# Puts the app icon and the full name into a built .app, which dx does not do. Run it after dx build and before signing.
# Usage: ./add-icon.sh path/to/OrbitalOutpost.app
set -e
[ -f "$1/Info.plist" ] || { echo "Usage: $0 path/to/App.app" >&2; exit 1; }
app="$(cd "$1" && pwd)"
cd "$(dirname "$0")"
part="$(mktemp)"
trap 'rm -f "$part"' EXIT
min="$(/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$app/Info.plist" 2>/dev/null || echo 15.0)"
xcrun actool icon/Assets.xcassets --compile "$app" --platform iphoneos \
  --minimum-deployment-target "$min" --target-device ipad --target-device iphone \
  --app-icon AppIcon --output-partial-info-plist "$part" --errors --warnings
/usr/libexec/PlistBuddy -c "Merge $part" "$app/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName Orbital Outpost' "$app/Info.plist"   # dx drops the space
