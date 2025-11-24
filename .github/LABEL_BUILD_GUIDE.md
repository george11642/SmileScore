# EAS Build with GitHub Labels

This repository uses GitHub labels to trigger EAS builds for pull requests.

## Label Format

Use the following label format to trigger builds:

```
eas-build-[platform]:[profile]
```

### Valid Platforms
- `ios` - iOS builds
- `android` - Android builds

### Valid Profiles
- `development` - Development build
- `preview` - Preview build (App Store TestFlight)
- `production` - Production build (App Store/Play Store)

## Examples

### Trigger iOS Production Build
Add the label: `eas-build-ios:production`

### Trigger Android Preview Build
Add the label: `eas-build-android:preview`

### Trigger Both Platforms for Production
Add labels:
- `eas-build-ios:production`
- `eas-build-android:production`

## How It Works

1. Create or open a pull request
2. Go to the "Labels" section on the right sidebar
3. Search for or create a label with the format `eas-build-[platform]:[profile]`
4. Apply the label to the pull request
5. The GitHub Actions workflow will automatically:
   - Detect the label
   - Parse the platform and profile
   - Trigger the EAS build
   - Comment on the PR with build status

## Build Status

Once a build is triggered:
- Build progress can be monitored in the "Actions" tab
- A comment will be posted on the PR with the build status
- Build artifacts will be available in the EAS dashboard

## Prerequisites

The following secrets must be configured in GitHub:
- `EXPO_TOKEN` - Your Expo/EAS authentication token
- `VERCEL_TOKEN` - Vercel authentication token (for web deploys)
- `VERCEL_ORG_ID` - Your Vercel organization ID
- `VERCEL_PROJECT_ID` - Your Vercel project ID

## Available Workflows

### 1. EAS Build Workflow (`eas-build.yml`)
- Triggers: Pull request labeled with `eas-build-*`
- Supports: iOS and Android builds
- Profiles: development, preview, production

### 2. Vercel Deployment Workflow (`vercel-deploy.yml`)
- Triggers: Push to main branch or changes to web/mobile directories
- Auto-deploys to Vercel production
- Requires: Vercel environment variables

## Troubleshooting

### Invalid Label Format
Ensure the label exactly matches: `eas-build-[platform]:[profile]`
- Example: `eas-build-ios:production` ✅
- Example: `eas build ios production` ❌

### Build Not Triggering
1. Check that the label is applied to the pull request
2. Verify the label format is correct
3. Check GitHub Actions logs in the "Actions" tab
4. Ensure `EXPO_TOKEN` secret is configured

### Build Fails
1. Check the full build logs in the EAS dashboard
2. Review the GitHub Actions logs for error messages
3. Ensure all dependencies are properly installed
4. Verify environment variables are set correctly

## Manual EAS Build (Without Labels)

If you prefer to build manually without labels:

```bash
cd mobile
npx eas-cli build --platform ios --profile production
```

For more information, visit the [EAS documentation](https://docs.expo.dev/eas-update/introduction/).

