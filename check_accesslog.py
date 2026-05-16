import sqlite3

# Connect to the database
conn = sqlite3.connect('backend/database.db')
cursor = conn.cursor()

# 1. Identify table names (handling potential pluralization)
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
all_tables = [t[0].lower() for t in cursor.fetchall()]

# Identify the correct names used by your SQLAlchemy models
user_t = "users" if "users" in all_tables else "user"
log_t = "access_logs" if "access_logs" in all_tables else "access_log"
comp_t = "companies" if "companies" in all_tables else "company"

print(f"\n--- BREWER-NASH STATE AUDIT: {log_t.upper()} ---")
print("Objective: Prove the system tracks history to enforce the Chinese Wall.")
print("-" * 75)

# 2. Execute a joined query to show readable data
# This fulfills the "Persuasiveness" requirement by showing names, not IDs.
query = f"""
    SELECT l.id, u.username, c.name, l.timestamp 
    FROM {log_t} l
    JOIN {user_t} u ON l.user_id = u.id
    JOIN {comp_t} c ON l.company_id = c.id
    ORDER BY l.timestamp ASC
"""

try:
    cursor.execute(query)
    rows = cursor.fetchall()
    
    if not rows:
        print("No access history recorded yet. The wall is currently 'Clean'.")
    else:
        print(f"{'Log ID':<8} | {'Agent':<15} | {'Company Accessed':<20} | {'Timestamp'}")
        print("-" * 75)
        for row in rows:
            print(f"{row[0]:<8} | {row[1]:<15} | {row[2]:<20} | {row[3]}")
except Exception as e:
    print(f"Error querying logs: {e}")
    print("Falling back to raw select...")
    cursor.execute(f"SELECT * FROM {log_t}")
    [print(row) for row in cursor.fetchall()]

print("-" * 75)
print("Result: These records form the 'History' used by _evaluate_wall().")
conn.close()