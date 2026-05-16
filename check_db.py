import sqlite3

# Connect to the SQLite database [cite: 15]
conn = sqlite3.connect('backend/database.db')
cursor = conn.cursor()

print(f"{'ID':<5} | {'Filename':<30} | {'Wrapped Key (Partial)':<20}")
print("-" * 70)

# Query the FileMetadata table [cite: 151, 404]
cursor.execute("SELECT id, filename, wrapped_key FROM files")
for row in cursor.fetchall():
    # Only show the first 20 chars of the key so it fits on screen
    print(f"{row[0]:<5} | {row[1]:<30} | {str(row[2])[:20]}...")

conn.close()