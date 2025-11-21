// Generate VAPID keys for web push notifications
const crypto = require('crypto');

function generateVAPIDKeys() {
  const curve = crypto.createECDH('prime256v1');
  curve.generateKeys();
  
  const publicKey = curve.getPublicKey('base64url');
  const privateKey = curve.getPrivateKey('base64url');
  
  return { publicKey, privateKey };
}

const keys = generateVAPIDKeys();
console.log('VAPID Public Key:', keys.publicKey);
console.log('VAPID Private Key:', keys.privateKey);
console.log('\nAdd this to app.json:');
console.log(JSON.stringify({
  web: {
    notification: {
      vapidPublicKey: keys.publicKey
    }
  }
}, null, 2));

