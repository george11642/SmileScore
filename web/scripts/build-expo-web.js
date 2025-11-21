const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🏗️  Building Expo web app...');

const webDir = path.join(__dirname, '..');
const mobileDir = path.join(__dirname, '..', '..', 'mobile');
const outputDir = path.join(webDir, 'public', 'app');

try {
  // Ensure output directory exists
  if (!fs.existsSync(path.join(webDir, 'public'))) {
    fs.mkdirSync(path.join(webDir, 'public'), { recursive: true });
  }

  // Remove old build if it exists
  if (fs.existsSync(outputDir)) {
    console.log('🧹 Cleaning old Expo web build...');
    fs.rmSync(outputDir, { recursive: true, force: true });
  }

  // Build Expo web app
  console.log('📦 Exporting Expo web app...');
  execSync('npx expo export:web --output-dir ../web/public/app', {
    stdio: 'inherit',
    cwd: mobileDir,
    env: { ...process.env, NODE_ENV: 'production' },
  });

  console.log('✅ Expo web app built and copied to web/public/app');
  console.log(`📁 Output directory: ${outputDir}`);
} catch (error) {
  console.error('❌ Error building Expo web app:', error.message);
  process.exit(1);
}

