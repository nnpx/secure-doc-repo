from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import os
import shutil
import base64
import shutil

import models
from database import engine, SessionLocal
import security_logic

app = FastAPI(title="Doc Repo API")

# --- CORS CONFIGURATION ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"], # React Vite default port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# It ensures your SQLite tables are created as soon as the app starts.
models.Base.metadata.create_all(bind=engine)

# Ensure the upload directory exists
UPLOAD_DIR = "uploads"
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# This dependency is the "bridge" between your API and the Database.
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.get("/")
def read_root():
    return {"status": "Doc Repo Backend is Online"}

# --- REGISTER & LOGIN ROUTE ---

@app.post("/register")
def register_user(username: str = Form(...), public_key: str = Form(...), db: Session = Depends(get_db)):
    """Saves the user and their RSA Public Key."""
    existing_user = db.query(models.User).filter(models.User.username == username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    new_user = models.User(username=username, public_key=public_key)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "User registered", "user_id": new_user.id}

@app.post("/login")
def login_user(username: str = Form(...), db: Session = Depends(get_db)):
    """Simple mock login for the demo to retrieve the user ID and Public Key."""
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return {"user_id": user.id, "username": user.username, "public_key": user.public_key}

# --- UPLOAD ROUTE ---

@app.post("/upload")
async def upload_file(
    user_id: int = Form(...),
    company_id: int = Form(...), 
    wrapped_key: str = Form(...),
    file_hash: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. The Brewer-Nash "Write Check"
    # Ensure the user isn't uploading to a conflicted company!
    allowed, message = security_logic.check_chinese_wall_by_company(db, user_id, company_id)
    if not allowed:
        raise HTTPException(status_code=403, detail=message)

    # 2. Save physical file
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # 3. Dynamically save the correct company_id
    new_file_record = models.FileMetadata(
        filename=file.filename,
        encrypted_blob_path=file_path,
        wrapped_key=wrapped_key,
        file_hash=file_hash,
        company_id=company_id 
    )
    db.add(new_file_record)
    
    # 4. Log the Write Access!
    # Uploading a file now officially places you on that side of the Wall.
    new_log = models.AccessLog(user_id=user_id, company_id=company_id)
    db.add(new_log)
    
    db.commit()
    db.refresh(new_file_record)

    return {
        "message": "File uploaded", 
        "file_id": new_file_record.id,
        "zero_knowledge_status": "Confirmed (Server cannot decrypt)"
    }


# --- DOWNLOAD ROUTE ---

# ---  Secure Identity Resolver ---
def get_current_user(
    authorization: str = Header(...), 
    db: Session = Depends(get_db)
):
    """
    Security Fix for IDOR: Instead of trusting a URL parameter, 
    we extract the user identity from the Authorization header.
    In a production app, this would decode and verify a JWT.
    For this demo, we expect: "Bearer <username>"
    """
    try:
        scheme, username = authorization.split()
        if scheme.lower() != "bearer":
            raise ValueError()
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authentication header format.")
        
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid token: User not found.")
        
    return user


@app.get("/download/{file_id}")
def download_file(
    file_id: int, 
    current_user: models.User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """
    The Gatekeeper: Checks the Chinese Wall before releasing encrypted data.
    """
    # 1. Run the Chinese Wall Check using the verified identity
    allowed, message = security_logic.check_chinese_wall(db, current_user.id, file_id)
    
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail=message
        )

    # 2. Log the access
    file = db.query(models.FileMetadata).filter(models.FileMetadata.id == file_id).first()
    if not file:
         raise HTTPException(status_code=404, detail="File not found in database.")

    new_log = models.AccessLog(user_id=current_user.id, company_id=file.company_id)
    db.add(new_log)
    db.commit()

    # 3. Read the encrypted blob from disk
    if not os.path.exists(file.encrypted_blob_path):
        raise HTTPException(status_code=404, detail="Physical file missing.")

    # Read the actual binary file and encode it as Base64 for the frontend
    with open(file.encrypted_blob_path, "rb") as f:
        file_bytes = f.read()
        encoded_blob = base64.b64encode(file_bytes).decode('utf-8')

    # 4. Release the data
    return {
        "filename": file.filename,
        "wrapped_key": file.wrapped_key,
        "file_hash": file.file_hash,
        "encrypted_blob_base64": encoded_blob, # Send the actual file!
        "instruction": "Use your local Private RSA Key to unwrap the AES key, then decrypt the blob."
    }