from database import SessionLocal, engine
import models
import os

# Rationale: Re-create tables to ensure a fresh start
models.Base.metadata.drop_all(bind=engine)
models.Base.metadata.create_all(bind=engine)

def seed_data():
    db = SessionLocal()

    # 1. Create Conflict Classes
    tech_class = models.ConflictClass(name="Smartphone Manufacturers")
    finance_class = models.ConflictClass(name="Global Investment Banks")
    db.add_all([tech_class, finance_class])
    db.commit()

    # 2. Create Rival Companies
    apple = models.Company(name="Apple", conflict_class_id=tech_class.id)
    samsung = models.Company(name="Samsung", conflict_class_id=tech_class.id)
    goldman = models.Company(name="Goldman Sachs", conflict_class_id=finance_class.id)
    db.add_all([apple, samsung, goldman])
    db.commit()

    # 3. Create a Test User (ID will be 1)
    # user_inky = models.User(username="Inky", public_key="MOCK_PUBLIC_KEY")
    # db.add(user_inky)
    # db.commit()

    # 4. Create Dummy File Records (The missing players!)
    # Rationale: We link these to the companies we just created.
    # file1 = models.FileMetadata(
    #     filename="apple_design_secrets.enc",
    #     encrypted_blob_path="uploads/apple_design_secrets.enc",
    #     wrapped_key="RSA_ENCRYPTED_AES_KEY_FOR_APPLE",
    #     company_id=apple.id
    # )
    
    # file2 = models.FileMetadata(
    #     filename="samsung_product_roadmap.enc",
    #     encrypted_blob_path="uploads/samsung_product_roadmap.enc",
    #     wrapped_key="RSA_ENCRYPTED_AES_KEY_FOR_SAMSUNG",
    #     company_id=samsung.id
    # )

    # db.add_all([file1, file2])
    # db.commit()

    print("--- SEEDING COMPLETE ---")
    # print(f"User created: {user_inky.username} (ID: {user_inky.id})")
    # print(f"File 1 (Apple) created: ID {file1.id}")
    # print(f"File 2 (Samsung) created: ID {file2.id}")
    # print("-------------------------")
    db.close()

if __name__ == "__main__":
    seed_data()