const sharp = require('sharp')
const path = require('path')

const source = path.join(
  __dirname,
  'public',
  'kibs-business-manager.png'
)

const icons = [
  { name: 'pwa-192x192.png', size: 192 },
  { name: 'pwa-512x512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
]

async function generateIcons() {
  for (const icon of icons) {
    await sharp(source)
      .resize(icon.size, icon.size, {
        fit: 'contain',
        background: '#ffffff',
      })
      .png()
      .toFile(path.join(__dirname, 'public', icon.name))

    console.log(`Created ${icon.name}`)
  }

  console.log('All application icons generated successfully.')
}

generateIcons().catch(console.error)