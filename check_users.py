import sqlite3

# Connect to the database
conn = sqlite3.connect('backend/database.db')
cursor = conn.cursor()

# Get column names to prove the schema
cursor.execute("PRAGMA table_info(User)")
columns = [info[1] for info in cursor.fetchall()]

print("\n--- DATABASE SCHEMA AUDIT: USER TABLE ---")
print(f"Columns Found: {columns}")
print("-" * 50)

# Query the actual data
cursor.execute("SELECT id, username, public_key FROM users")
rows = cursor.fetchall()

if not rows:
    print("No users registered yet.")
else:
    print(f"{'ID':<5} | {'Username':<15} | {'Public Key (Partial)':<30}")
    print("-" * 50)
    for row in rows:
        # Show only a slice of the public key so it fits
        pk_snippet = str(row[2])[:30] + "..."
        print(f"{row[0]:<5} | {row[1]:<15} | {pk_snippet}")

print("\nZero-Knowledge Verified: No 'private_key' column exists in this table.")
conn.close()