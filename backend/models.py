from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    public_key = Column(String)  # RSA Public Key (for Zero-Knowledge)
    access_logs = relationship("AccessLog", back_populates="user")

class ConflictClass(Base):
    __tablename__ = "conflict_classes"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True) # e.g., "Banking", "Law"
    companies = relationship("Company", back_populates="conflict_class")

class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True) # e.g., "Coke", "Pepsi"
    conflict_class_id = Column(Integer, ForeignKey("conflict_classes.id"))
    conflict_class = relationship("ConflictClass", back_populates="companies")
    files = relationship("FileMetadata", back_populates="company")

class FileMetadata(Base):
    __tablename__ = "files"
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String)
    encrypted_blob_path = Column(String) # Path to the AES-encrypted file
    wrapped_key = Column(String)         # The AES key encrypted with User's RSA Public Key
    file_hash = Column(String)           # SHA-256 Hash
    company_id = Column(Integer, ForeignKey("companies.id"))
    company = relationship("Company", back_populates="files")

class AccessLog(Base):
    __tablename__ = "access_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    company_id = Column(Integer, ForeignKey("companies.id"))
    timestamp = Column(DateTime, default=datetime.utcnow)
    user = relationship("User", back_populates="access_logs")
    company = relationship("Company") # This allows conflict.company.name to work!