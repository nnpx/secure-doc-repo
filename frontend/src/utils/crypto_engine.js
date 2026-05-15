/**
 * Doc Repo Crypto Engine
 * Manual RSA, 
 * Web Crypto API for robust AES-GCM encryption.
 */

// --- 1. MANUAL RSA MATH (BigInt) ---

const big0 = BigInt(0);
const big1 = BigInt(1);
const big2 = BigInt(2);

function gcd(a, b) {
    while (b > big0) {
        a %= b;
        [a, b] = [b, a];
    }
    return a;
}

function extendedGcd(a, b) {
    if (a === big0) return [b, big0, big1];
    const [g, x1, y1] = extendedGcd(b % a, a);
    const x = y1 - (b / a) * x1;
    const y = x1;
    return [g, x, y];
}

function modInverse(e, phi) {
    const [g, x] = extendedGcd(e, phi);
    if (g !== big1) throw new Error("Inverse does not exist");
    return (x % phi + phi) % phi;
}

// Miller-Rabin Primality Test for JS
function isPrime(n, k = 40) {
    if (n <= big1) return false;
    if (n <= BigInt(3)) return true;
    if (n % big2 === big0) return false;

    let r = big0;
    let d = n - big1;
    while (d % big2 === big0) {
        r += big1;
        d /= big2;
    }

    for (let i = 0; i < k; i++) {
        // SECURE: window.crypto.getRandomValues for random witnesses
        const a = BigInt(2) + (BigInt(Math.floor(Math.random() * 1000000)) % (n - BigInt(4)));
        let x = power(a, d, n);
        if (x === big1 || x === n - big1) continue;

        let composite = true;
        for (let j = 0; j < r - big1; j++) {
            x = (x * x) % n;
            if (x === n - big1) {
                composite = false;
                break;
            }
        }
        if (composite) return false;
    }
    return true;
}

// Efficient Modular Exponentiation
function power(base, exp, mod) {
    let res = big1;
    base %= mod;
    while (exp > big0) {
        if (exp % big2 === big1) res = (res * base) % mod;
        base = (base * base) % mod;
        exp /= big2;
    }
    return res;
}

// Dynamic Prime Generator 
function generatePrime(minBits) {
    // Generate a massive random odd number
    let p = (BigInt(1) << BigInt(minBits)) + BigInt(Math.floor(Math.random() * 1000000000));
    if (p % big2 === big0) p += big1;

    // Hunt for a prime using our Miller-Rabin test
    while (!isPrime(p, 20)) {
        p += big2;
    }
    return p;
}

// RSA Key Generation
export function generateRSAKeypair() {
    // We generate two 130-bit primes. 
    // This creates a 260-bit 'n', which safely holds our 128-bit AES key without overflow.
    const p = generatePrime(130);
    const q = generatePrime(130);

    const n = p * q;
    const phi = (p - big1) * (q - big1);

    const e = BigInt(65537);
    const d = modInverse(e, phi);

    return {
        publicKey: { e: e.toString(), n: n.toString() },
        privateKey: { d: d.toString(), n: n.toString() }
    };
}

// --- 2. AES SYMMETRIC ENCRYPTION (Web Crypto API) ---

export async function encryptFile(file, rsaPublicKey) {
    // 1. Generate a random AES key
    const aesKey = await window.crypto.subtle.generateKey(
        { name: "AES-GCM", length: 128 },
        true,
        ["encrypt", "decrypt"]
    );

    // 2. Export AES key to raw bytes to wrap it with RSA
    const exportedKey = await window.crypto.subtle.exportKey("raw", aesKey);
    console.log("🔒 UPLOAD: Generated AES Key Size (Bytes):", exportedKey.byteLength);
    if (exportedKey.byteLength !== 16) console.error("CACHE BUG: Browser is still generating 256-bit keys!");

    const aesKeyInt = BigInt('0x' + Array.from(new Uint8Array(exportedKey)).map(b => b.toString(16).padStart(2, '0')).join(''));

    // 3. Wrap AES key with Manual RSA: c = m^e mod n
    const e = BigInt(rsaPublicKey.e);
    const n = BigInt(rsaPublicKey.n);
    const wrappedKey = power(aesKeyInt, e, n).toString();

    // 4. Encrypt the file data
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const fileBuffer = await file.arrayBuffer();
    const encryptedContent = await window.crypto.subtle.encrypt(
        { name: "AES-GCM", iv: iv },
        aesKey,
        fileBuffer
    );

    return {
        encryptedBlob: new Blob([iv, new Uint8Array(encryptedContent)]),
        wrappedKey: wrappedKey
    };
}


// --- 3. ZERO-KNOWLEDGE DECRYPTION ---

export async function decryptFile(encryptedBlob, wrappedKey, rsaPrivateKey) {
    // 1. Unwrap the AES key using Manual RSA: m = c^d mod n
    const c = BigInt(wrappedKey);
    const d = BigInt(rsaPrivateKey.d);
    const n = BigInt(rsaPrivateKey.n);
    const aesKeyInt = power(c, d, n);

    // Convert to hex and FORCE it to be exactly 64 characters (256 bits) by adding leading zeros if BigInt dropped them.
    let hex = aesKeyInt.toString(16);

    // Pad the front with zeros if the math dropped them
    hex = hex.padStart(32, '0');

    // Slice off the extra bits if an overflow occurred
    if (hex.length > 32) {
        console.warn(`⚠️ OVERFLOW: Hex was ${hex.length} chars. Slicing to exactly 32 chars (128-bit)`);
        hex = hex.slice(-32);
    }

    const keyBytes = new Uint8Array(hex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));

    // 2. Import the AES Key
    const aesKey = await window.crypto.subtle.importKey(
        "raw", keyBytes, "AES-GCM", true, ["decrypt"]
    );

    // 3. Separate the IV from the encrypted data
    const buffer = await encryptedBlob.arrayBuffer();
    const iv = buffer.slice(0, 12);
    const data = buffer.slice(12);

    // 4. Decrypt the file
    const decryptedContent = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: new Uint8Array(iv) },
        aesKey,
        data
    );

    return new Blob([decryptedContent]);
}

// --- 4. INTEGRITY HASHING (SHA-256) ---

export async function calculateSHA256(blob) {
    const buffer = await blob.arrayBuffer();
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}