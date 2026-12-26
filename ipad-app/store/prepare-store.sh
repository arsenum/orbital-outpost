#!/bin/sh
# Makes a built .app ready for App Store signing. It does not sign or upload anything.
# Run it on a Mac with Xcode 26 or later, on a copy of the .app, after finish-app.sh.
# Usage: ./prepare-store.sh path/to/App.app VERSION BUILD     for example: ./prepare-store.sh App.app 1.0.0 1
set -e
[ -f "$1/Info.plist" ] && [ -n "$3" ] || { echo "Usage: $0 path/to/App.app VERSION BUILD" >&2; exit 1; }
app="$(cd "$1" && pwd)"; version="$2"; build="$3"
cd "$(dirname "$0")"
info="$app/Info.plist"
put() { plutil -replace "$1" "$2" "$3" "$info"; }

min=26.0     # the game's WebGPU graphics need iPadOS 26. The binary must be built for the same version.

# Step 1. The app itself: these belong in ipad-app as soon as they have run on a Mac.
put UIDeviceFamily -json '[2]'                          # iPad only
put MinimumOSVersion -string "$min"
xcrun ibtool --compile "$app/LaunchScreen.storyboardc" --target-device ipad --minimum-deployment-target "$min" LaunchScreen.storyboard

# Step 2. Only for the store.
put CFBundleShortVersionString -string "$version"
put CFBundleVersion -string "$build"
put CFBundlePackageType -string APPL
put CFBundleInfoDictionaryVersion -string 6.0
put CFBundleIconName -string AppIcon
put CFBundleSupportedPlatforms -json '["iPhoneOS"]'     # this is also the value for iPad
put ITSAppUsesNonExemptEncryption -bool NO

# No voice questions in the store build: store-files.py turns speech recognition off in the game.
for key in NSMicrophoneUsageDescription NSSpeechRecognitionUsageDescription; do plutil -remove "$key" "$info" >/dev/null 2>&1 || true; done

# Which Xcode and SDK built it. App Store Connect reads these.
sdk="$(xcrun --sdk iphoneos --show-sdk-version)"
sdkbuild="$(xcrun --sdk iphoneos --show-sdk-build-version)"
xcode="$(xcodebuild -version | awk 'NR==1 {split($2, v, "."); printf "%02d%d%d", v[1], v[2], v[3]}')"
put DTPlatformName -string iphoneos
put DTPlatformVersion -string "$sdk"
put DTPlatformBuild -string "$sdkbuild"
put DTSDKName -string "iphoneos$sdk"
put DTSDKBuild -string "$sdkbuild"
put DTXcode -string "$xcode"
put DTXcodeBuild -string "$(xcodebuild -version | awk 'NR==2 {print $3}')"
put DTCompiler -string com.apple.compilers.llvm.clang.1_0
put BuildMachineOSBuild -string "$(sw_vers -buildVersion)"

cp PrivacyInfo.xcprivacy "$app/"
rm -rf "$app/_CodeSignature" "$app/embedded.mobileprovision"     # the development signature
python3 store-files.py "$app"
plutil -lint "$info" "$app/PrivacyInfo.xcprivacy"

exe="$app/$(plutil -extract CFBundleExecutable raw "$info")"
vtool -show-build "$exe" | grep -qE "(minos|version) $min" || echo "WARNING: the binary was not built for iPadOS $min. Set IPHONEOS_DEPLOYMENT_TARGET=$min for dx build." >&2
echo "Functions that need a stated reason in PrivacyInfo.xcprivacy (file times are stated already):"
nm -u "$exe" | grep -E '_(stat|fstat|fstatat|lstat|getattrlist.*|mach_absolute_time|statfs|fstatfs|statvfs|fstatvfs)$|NSUserDefaults' || true
echo "Ready for signing: $app"
