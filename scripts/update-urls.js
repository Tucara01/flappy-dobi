#!/usr/bin/env node

/**
 * Script to update URLs in manifest.json and farcaster.json
 * Usage: node scripts/update-urls.js <new-url>
 * Example: node scripts/update-urls.js https://abc123.ngrok-free.app
 */

const fs = require('fs');
const path = require('path');

const newUrl = process.argv[2];

if (!newUrl) {
  console.error('❌ Please provide a URL');
  console.log('Usage: node scripts/update-urls.js <new-url>');
  console.log('Example: node scripts/update-urls.js https://abc123.ngrok-free.app');
  process.exit(1);
}

// Validate URL format
try {
  new URL(newUrl);
} catch (error) {
  console.error('❌ Invalid URL format');
  process.exit(1);
}

const files = [
  {
    path: 'public/manifest.json',
    name: 'Manifest'
  },
  {
    path: '.well-known/farcaster.json',
    name: 'Farcaster Config'
  }
];

console.log(`🔄 Updating URLs to: ${newUrl}\n`);

files.forEach(file => {
  try {
    const filePath = path.join(process.cwd(), file.path);
    
    if (!fs.existsSync(filePath)) {
      console.log(`⚠️  ${file.name}: File not found (${file.path})`);
      return;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(content);
    
    let updated = false;
    
    // Update manifest.json structure
    if (data.miniapp) {
      const oldUrl = data.miniapp.homeUrl;
      data.miniapp.homeUrl = newUrl;
      data.miniapp.iconUrl = `${newUrl}/icon.png`;
      data.miniapp.imageUrl = `${newUrl}/api/opengraph-image`;
      data.miniapp.splashImageUrl = `${newUrl}/splash.png`;
      data.miniapp.webhookUrl = `${newUrl}/api/webhook`;
      
      if (oldUrl !== newUrl) {
        updated = true;
        console.log(`✅ ${file.name}: Updated from ${oldUrl} to ${newUrl}`);
      } else {
        console.log(`ℹ️  ${file.name}: Already up to date`);
      }
    }
    
    // Update farcaster.json structure
    if (data.icon) {
      const oldUrl = data.icon.replace('/icon.png', '');
      data.icon = `${newUrl}/icon.png`;
      data.splash = `${newUrl}/splash.png`;
      data.webhookUrl = `${newUrl}/api/webhook`;
      
      if (oldUrl !== newUrl) {
        updated = true;
        console.log(`✅ ${file.name}: Updated from ${oldUrl} to ${newUrl}`);
      } else {
        console.log(`ℹ️  ${file.name}: Already up to date`);
      }
    }
    
    if (updated) {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    }
    
  } catch (error) {
    console.error(`❌ ${file.name}: Error updating file - ${error.message}`);
  }
});

console.log('\n🎉 URL update completed!');
console.log('\n📋 Next steps:');
console.log('1. Restart your development server');
console.log('2. Test the URLs:');
console.log(`   - ${newUrl}/manifest.json`);
console.log(`   - ${newUrl}/.well-known/farcaster.json`);
console.log('3. Test in Farcaster validation tool');
