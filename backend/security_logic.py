def _evaluate_wall(db, user_id: int, target_company):
    """The Core Engine: Evaluates the Brewer-Nash model."""
    import models
    
    # 1. Get every action the user has ever taken
    user_accesses = db.query(models.AccessLog).filter(models.AccessLog.user_id == user_id).all()
    
    print(f"      -> User History: {[f'{a.company.name}' for a in user_accesses]}")

    # 2. Check for conflicts
    for access in user_accesses:
        # If the companies are in the same conflict class (e.g., both are Tech)
        if access.company.conflict_class_id == target_company.conflict_class_id:
            # And it is NOT the same company... BLOCK!
            if access.company_id != target_company.id:
                print(f"      🚨 WALL TRIGGERED: User is bound to {access.company.name}.")
                return False, f"Conflict of Interest: You are bound to {access.company.name}."
                
    print("      ✅ Access Granted.")
    return True, "Access granted."


def check_chinese_wall_by_company(db, user_id: int, company_id: int):
    """Called during UPLOAD."""
    import models
    target_company = db.query(models.Company).filter(models.Company.id == company_id).first()
    
    print(f"\n--- UPLOAD CHECK ---")
    print(f"Agent {user_id} attempting to WRITE to {target_company.name}")
    
    return _evaluate_wall(db, user_id, target_company)


def check_chinese_wall(db, user_id: int, file_id: int):
    """Called during DOWNLOAD."""
    import models
    file = db.query(models.FileMetadata).filter(models.FileMetadata.id == file_id).first()
    if not file:
        return False, "File not found in database."

    target_company = file.company
    print(f"\n--- DOWNLOAD CHECK ---")
    print(f"Agent {user_id} attempting to READ from {target_company.name}")
    
    return _evaluate_wall(db, user_id, target_company)