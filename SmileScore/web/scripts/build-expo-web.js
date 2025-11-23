const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🏗️  Building Expo web app...');

const webDir = path.join(__dirname, '..');
const mobileDir = path.join(__dirname, '..', '..', 'mobile');
const outputDir = path.join(webDir, 'public', 'app');

// Ensure output directory exists
if (!fs.existsSync(path.join(webDir, 'public'))) {
  fs.mkdirSync(path.join(webDir, 'public'), { recursive: true });
}

// Remove old build if it exists
if (fs.existsSync(outputDir)) {
  console.log('🧹 Cleaning old Expo web build...');
  fs.rmSync(outputDir, { recursive: true, force: true });
}

// Check if mobile node_modules exists, if not install dependencies
const mobileNodeModules = path.join(mobileDir, 'node_modules');
if (!fs.existsSync(mobileNodeModules)) {
  console.log('📦 Installing mobile dependencies...');
  try {
    execSync('npm install', {
      stdio: 'inherit',
      cwd: mobileDir,
      env: { ...process.env, NODE_ENV: 'production' },
    });
    console.log('✅ Mobile dependencies installed');
  } catch (error) {
    console.error('❌ Failed to install mobile dependencies:', error.message);
    process.exit(1);
  }
}

// Build Expo web app
console.log('📦 Exporting Expo web app...');
console.log(`📁 Mobile directory: ${mobileDir}`);
console.log(`📁 Output directory: ${outputDir}`);

// Use absolute path for output to avoid path issues
const absoluteOutputDir = path.resolve(outputDir);

// Try to use expo CLI from node_modules
const expoCliPath = path.join(mobileDir, 'node_modules', '@expo', 'cli', 'build', 'bin', 'cli.js');
const npxBinPath = path.join(mobileDir, 'node_modules', '.bin', 'npx');

try {
  if (fs.existsSync(expoCliPath)) {
    // Use Expo CLI directly
    console.log('📦 Using Expo CLI from node_modules');
    execSync(`node "${expoCliPath}" export:web --output-dir "${absoluteOutputDir}"`, {
      stdio: 'inherit',
      cwd: mobileDir,
      env: { ...process.env, NODE_ENV: 'production' },
    });
  } else if (fs.existsSync(npxBinPath)) {
    // Use npx from node_modules
    console.log('📦 Using npx from node_modules');
    execSync(`node "${npxBinPath}" expo export:web --output-dir "${absoluteOutputDir}"`, {
      stdio: 'inherit',
      cwd: mobileDir,
      env: { ...process.env, NODE_ENV: 'production' },
    });
  } else {
    // Fallback: try to find expo in PATH or use require
    console.log('📦 Using npx (system)');
    // Use require.resolve to find expo package
    try {
      const expoPackagePath = require.resolve('expo/package.json', { paths: [mobileDir] });
      const expoDir = path.dirname(expoPackagePath);
      const expoBin = path.join(expoDir, '..', 'cli', 'build', 'bin', 'cli.js');
      
      if (fs.existsSync(expoBin)) {
        execSync(`node "${expoBin}" export:web --output-dir "${absoluteOutputDir}"`, {
          stdio: 'inherit',
          cwd: mobileDir,
          env: { ...process.env, NODE_ENV: 'production' },
        });
      } else {
        throw new Error('Could not find Expo CLI');
      }
    } catch (resolveError) {
      // Last resort: try with system npx (might work if in PATH)
      execSync(`npx --yes expo export:web --output-dir "${absoluteOutputDir}"`, {
        stdio: 'inherit',
        cwd: mobileDir,
        env: { ...process.env, NODE_ENV: 'production' },
      });
    }
  }

  console.log('✅ Expo web app built and copied to web/public/app');
  console.log(`📁 Output directory: ${outputDir}`);
} catch (error) {
  console.error('❌ Error building Expo web app:', error.message);
  console.error('Full error:', error);
  process.exit(1);
}

