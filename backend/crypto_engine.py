import secrets

# We're using smallish primes (1024-bit) for the demo to keep it fast, 
# but the logic is identical for 2048-bit keys.

def gcd(a, b):
    """Standard Greatest Common Divisor logic."""
    while b:
        a, b = b, a % b
    return a

def extended_gcd(a, b):
    """The engine for finding the private key (d)."""
    if a == 0:
        return b, 0, 1
    gcd_val, x1, y1 = extended_gcd(b % a, a)
    x = y1 - (b // a) * x1
    y = x1
    return gcd_val, x, y

def mod_inverse(e, phi):
    """Calculates 'd' using the Extended Euclidean Algorithm."""
    gcd_val, x, y = extended_gcd(e, phi)
    if gcd_val != 1:
        raise Exception("Modular inverse does not exist")
    else:
        return x % phi

def is_prime(n, k=40): # Increased k for cryptographic certainty
    """
    Miller-Rabin Primality Test.
    Uses 'secrets' for cryptographically secure random numbers.
    """
    if n <= 1: return False
    if n <= 3: return True
    if n % 2 == 0: return False
   
    # Write n as 2^r * d + 1
    r, d = 0, n - 1
    while d % 2 == 0:
        r += 1
        d //= 2
       
    for _ in range(k):
        # Use secrets.randbelow to pick a random witness in range [2, n-2]
        a = secrets.randbelow(n - 4) + 2 
        
        x = pow(a, d, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True

def generate_keypair(keysize=1024):
    """The high-level logic for Phase 2."""
    # 1. Generate two large primes
    p = random.getrandbits(keysize // 2)
    while not is_prime(p):
        p = random.getrandbits(keysize // 2)
        
    q = random.getrandbits(keysize // 2)
    while not is_prime(q):
        q = random.getrandbits(keysize // 2)
        
    # 2. n = p * q
    n = p * q
    
    # 3. Phi = (p-1)(q-1)
    phi = (p - 1) * (q - 1)
    
    # 4. Public Exponent e
    e = 65537
    
    # 5. Private Exponent d
    d = mod_inverse(e, phi)
    
    # Return (Public Key, Private Key)
    # Public: (e, n), Private: (d, n)
    return ((e, n), (d, n))

def encrypt(pk, plaintext):
    """c = m^e mod n"""
    e, n = pk
    # Convert string to integer for math
    m = int.from_bytes(plaintext.encode(), 'big')
    if m >= n:
        raise ValueError("Plaintext too long for key size.")
    c = pow(m, e, n)
    return c

def decrypt(sk, ciphertext):
    """m = c^d mod n"""
    d, n = sk
    m = pow(ciphertext, d, n)
    # Convert integer back to string
    try:
        bytes_data = m.to_bytes((m.bit_length() + 7) // 8, 'big')
        return bytes_data.decode()
    except Exception:
        return "Decryption Failed: Invalid Key or Corrupted Data"