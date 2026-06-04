const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Note: This script uses Node.js native crypto to approximate browser Web Crypto API performance.
// Browser results may vary based on JS engine and hardware acceleration.

function generateAESKey() {
    return crypto.randomBytes(32);
}

function encryptAES(plaintext, key) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let ciphertext = cipher.update(plaintext, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return { ciphertext: ciphertext + authTag, iv: iv.toString('hex') };
}

function decryptAES(ciphertextCombined, ivHex, key) {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(ciphertextCombined.slice(-32), 'hex');
    const ciphertext = ciphertextCombined.slice(0, -32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    let plaintext = decipher.update(ciphertext, 'hex', 'utf8');
    plaintext += decipher.final('utf8');
    return plaintext;
}

function generateRSAKeys() {
    return crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
    });
}

function wrapAESKey(aesKey, publicKey) {
    return crypto.publicEncrypt(
        {
            key: publicKey,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: 'sha256',
        },
        aesKey
    );
}

function unwrapAESKey(wrappedKey, privateKey) {
    return crypto.privateDecrypt(
        {
            key: privateKey,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
            oaepHash: 'sha256',
        },
        wrappedKey
    );
}

function generateECDSAKeys() {
    return crypto.generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
    });
}

function signMessage(message, privateKey) {
    const sign = crypto.createSign('SHA256');
    sign.update(message);
    sign.end();
    return sign.sign(privateKey, 'hex');
}

function verifySignature(message, signature, publicKey) {
    const verify = crypto.createVerify('SHA256');
    verify.update(message);
    verify.end();
    return verify.verify(publicKey, signature, 'hex');
}

async function runBenchmark() {
    console.log("Starting Crypto Benchmark (Node.js Approximation of Web Crypto)...");
    const sizes = [1024, 10 * 1024, 100 * 1024]; // 1KB, 10KB, 100KB
    const results = [];

    const rsaKeys = generateRSAKeys();
    const ecdsaKeys = generateECDSAKeys();

    for (const size of sizes) {
        const payload = 'A'.repeat(size);
        const iterations = 100;
        
        const metrics = { size: `${size / 1024}KB`, aesEnc: 0, aesDec: 0, rsaWrap: 0, rsaUnwrap: 0, ecdsaSign: 0, ecdsaVerify: 0, totalPrep: 0 };

        for (let i = 0; i < iterations; i++) {
            // Prep time simulation
            const prepStart = performance.now();
            
            const aesKey = generateAESKey();
            
            const startAesEnc = performance.now();
            const { ciphertext, iv } = encryptAES(payload, aesKey);
            metrics.aesEnc += performance.now() - startAesEnc;
            
            const startRsaWrap = performance.now();
            const wrappedKey = wrapAESKey(aesKey, rsaKeys.publicKey);
            metrics.rsaWrap += performance.now() - startRsaWrap;
            
            const startSign = performance.now();
            const signature = signMessage(payload, ecdsaKeys.privateKey);
            metrics.ecdsaSign += performance.now() - startSign;
            
            metrics.totalPrep += performance.now() - prepStart;
            
            // Decrypt time simulation
            const startRsaUnwrap = performance.now();
            const unwrappedKey = unwrapAESKey(wrappedKey, rsaKeys.privateKey);
            metrics.rsaUnwrap += performance.now() - startRsaUnwrap;
            
            const startAesDec = performance.now();
            decryptAES(ciphertext, iv, unwrappedKey);
            metrics.aesDec += performance.now() - startAesDec;
            
            const startVerify = performance.now();
            verifySignature(payload, signature, ecdsaKeys.publicKey);
            metrics.ecdsaVerify += performance.now() - startVerify;
        }

        for (const key in metrics) {
            if (key !== 'size') metrics[key] = (metrics[key] / iterations).toFixed(3);
        }
        results.push(metrics);
    }

    const csvLines = [
        "Size,AES_Enc_ms,AES_Dec_ms,RSA_Wrap_ms,RSA_Unwrap_ms,ECDSA_Sign_ms,ECDSA_Verify_ms,Total_Prep_ms",
        ...results.map(r => `${r.size},${r.aesEnc},${r.aesDec},${r.rsaWrap},${r.rsaUnwrap},${r.ecdsaSign},${r.ecdsaVerify},${r.totalPrep}`)
    ];

    const resultsDir = path.join(__dirname, 'results');
    if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });
    fs.writeFileSync(path.join(resultsDir, 'crypto_results.csv'), csvLines.join('\n'));
    console.log("Results saved to evaluation/results/crypto_results.csv");
}

runBenchmark().catch(console.error);
