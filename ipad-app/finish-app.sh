#!/bin/sh
# Adds what dx leaves out of a built .app: the game's files as they are, the icon, the full name, the launch screen, iPad only, and the oldest iPadOS it runs on.
# Run it after dx build and before signing.
# Usage: ./finish-app.sh path/to/OrbitalOutpost.app
set -e
[ -f "$1/Info.plist" ] || { echo "Usage: $0 path/to/App.app" >&2; exit 1; }
app="$(cd "$1" && pwd)"
cd "$(dirname "$0")"
# dx packs pictures again: it keeps only the first picture of the crew's moving faces (faces/*.webp) and makes textures coarser.
[ -d "$app/assets/game" ] && [ -f assets/game/index.html ] || { echo "The game is missing in $app or here" >&2; exit 1; }
rm -rf "$app/assets/game"
cp -R assets/game "$app/assets/game"
diff -r assets/game "$app/assets/game"
min="$(sed -n 's/^IPHONEOS_DEPLOYMENT_TARGET = "\(.*\)"/\1/p' .cargo/config.toml)"
part="$(mktemp)"
trap 'rm -f "$part"' EXIT
xcrun actool icon/Assets.xcassets --compile "$app" --platform iphoneos \
  --minimum-deployment-target "$min" --target-device ipad \
  --app-icon AppIcon --output-partial-info-plist "$part" --errors --warnings
/usr/libexec/PlistBuddy -c "Merge $part" "$app/Info.plist"
xcrun ibtool --compile "$app/LaunchScreen.storyboardc" --target-device ipad --minimum-deployment-target "$min" LaunchScreen.storyboard
plutil -replace CFBundleDisplayName -string 'Orbital Outpost' "$app/Info.plist"   # dx drops the space
plutil -replace UIDeviceFamily -json '[2]' "$app/Info.plist"
plutil -replace MinimumOSVersion -string "$min" "$app/Info.plist"
