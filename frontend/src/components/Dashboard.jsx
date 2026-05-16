import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { encryptFile, decryptFile, calculateSHA256 } from '../utils/crypto_engine';


const API_URL = 'http://127.0.0.1:8000';


// Helper to display company names in the UI nicely
const COMPANY_MAP = {
    1: "Apple (Tech)",
    2: "Samsung (Tech)",
    3: "Goldman Sachs (Finance)"
};


export default function Dashboard() {
    // --- LOGIC ---
    const { currentUser, privateKey, logout } = useAuth();
    const [message, setMessage] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [downloadId, setDownloadId] = useState('');
    const [securityAlert, setSecurityAlert] = useState(null);
    const [selectedCompany, setSelectedCompany] = useState(1);


    // NEW: State to hold our Local Vault Roster
    const [localFiles, setLocalFiles] = useState([]);


    // NEW: Load the user's previously uploaded files when the dashboard opens
    useEffect(() => {
        if (currentUser) {
            const savedFiles = localStorage.getItem(`${currentUser.username}_files`);
            if (savedFiles) {
                setLocalFiles(JSON.parse(savedFiles));
            }
        }
    }, [currentUser]);


    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedFile) return;
        setMessage("Encrypting file locally...");
        setSecurityAlert(null);


        try {
            const publicKey = { e: "65537", n: privateKey.n };
            const { encryptedBlob, wrappedKey } = await encryptFile(selectedFile, publicKey);


            const fileHash = await calculateSHA256(encryptedBlob);


            const formData = new FormData();
            formData.append('user_id', currentUser.id);
            formData.append('company_id', selectedCompany);
            formData.append('wrapped_key', wrappedKey);
            formData.append('file_hash', fileHash);
            formData.append('file', encryptedBlob, selectedFile.name + ".enc");


            const response = await fetch(`${API_URL}/upload`, {
                method: 'POST',
                body: formData
            });


            if (!response.ok) {
                const errorData = await response.json();
                if (errorData.detail && errorData.detail.includes("Conflict of Interest")) {
                    setSecurityAlert({ type: 'WALL', message: errorData.detail });
                    throw new Error("Upload Blocked by Security Policy");
                }
                throw new Error(errorData.detail || "Upload failed");
            }
            const data = await response.json();


            // NEW: Add the successful upload to our Local Vault Roster
            const newFileRecord = {
                id: data.file_id,
                filename: selectedFile.name,
                companyName: COMPANY_MAP[selectedCompany],
                timestamp: new Date().toLocaleString()
            };


            const updatedFiles = [...localFiles, newFileRecord];
            setLocalFiles(updatedFiles);
            // Save it to localStorage so it survives page refreshes!
            localStorage.setItem(`${currentUser.username}_files`, JSON.stringify(updatedFiles));


            setMessage(`✅ Vault Secured! File ID: ${data.file_id} | SHA-256: ${fileHash.substring(0, 10)}...`);
        } catch (err) {
            setMessage(`🚨 Upload Error: ${err.message}`);
        }
    };


    const handleDownload = async (fileId) => {
        setMessage(`Requesting File ID ${fileId}...`);
        setSecurityAlert(null);


        try {
            const response = await fetch(`${API_URL}/download/${fileId}`, {
                headers: { 'Authorization': `Bearer ${currentUser.username}` }
            });


            if (!response.ok) {
                const errorData = await response.json();
                if (errorData.detail.includes("Conflict of Interest")) {
                    setSecurityAlert({ type: 'WALL', message: errorData.detail });
                    throw new Error("Access Denied by Security Policy");
                }
                throw new Error(errorData.detail);
            }


            const data = await response.json();
            setMessage(`Access Granted. Verifying file integrity...`);


            const byteCharacters = atob(data.encrypted_blob_base64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const realEncryptedBlob = new Blob([new Uint8Array(byteNumbers)]);


            const downloadedHash = await calculateSHA256(realEncryptedBlob);
            if (downloadedHash !== data.file_hash && data.file_hash) {
                setSecurityAlert({ type: 'CORRUPTION', message: "SHA-256 Mismatch! The file on the server has been tampered with." });
                throw new Error("Integrity check failed. Aborting decryption.");
            }


            setMessage(`✅ Integrity Verified. Unwrapping AES Key with RSA...`);
            const decryptedBlob = await decryptFile(realEncryptedBlob, data.wrapped_key, privateKey);


            const downloadUrl = URL.createObjectURL(decryptedBlob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = `DECRYPTED_${data.filename.replace('.enc', '')}`;
            document.body.appendChild(link);
            link.click();
            link.remove();


            setMessage(`✅ Success! File decrypted and saved.`);
        } catch (err) {
            if (!securityAlert) setMessage(`🚨 System: ${err.message}`);
        }
    };


    // --- UI LAYOUT ---
    return (
        <div style={{ minHeight: '100vh', backgroundColor: '#eef2f6', fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif', padding: '40px 20px' }}>
            <div style={{ maxWidth: '1200px', margin: '0 auto' }}>


                {/* Header Bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: '20px 30px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', marginBottom: '30px' }}>
                    <h2 style={{ margin: 0, color: '#1a1a1a', fontSize: '24px' }}>🛡️ Doc Repo Vault</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <span style={{ color: '#666', fontWeight: '500' }}>Agent: <strong style={{ color: '#1a1a1a' }}>{currentUser.username}</strong></span>
                        <button onClick={logout} style={{ padding: '8px 16px', background: '#ffebee', color: '#c62828', border: 'none', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}>Logout</button>
                    </div>
                </div>


                {/* Massive Persuasive Error Screen */}
                {securityAlert && (
                    <div style={{ background: 'linear-gradient(135deg, #d32f2f 0%, #b71c1c 100%)', color: 'white', padding: '30px', borderRadius: '12px', marginBottom: '30px', textAlign: 'center', boxShadow: '0 10px 25px rgba(211, 47, 47, 0.4)' }}>
                        <h1 style={{ margin: '0 0 10px 0', fontSize: '32px', letterSpacing: '2px' }}>🛑 ACCESS DENIED</h1>
                        <h2 style={{ margin: 0, fontWeight: '500', opacity: 0.9 }}>{securityAlert.type === 'WALL' ? 'Chinese Wall Policy Violation' : 'Data Corruption Detected'}</h2>
                        <p style={{ fontSize: '18px', marginTop: '15px', backgroundColor: 'rgba(0,0,0,0.2)', display: 'inline-block', padding: '10px 20px', borderRadius: '6px' }}>{securityAlert.message}</p>
                    </div>
                )}


                {/* System Logs (Terminal Style) */}
                <div style={{ backgroundColor: '#1e1e1e', color: '#00ff00', padding: '20px 30px', borderRadius: '12px', marginBottom: '30px', fontFamily: '"Fira Code", "Courier New", Courier, monospace', boxShadow: '0 8px 20px rgba(0,0,0,0.15)' }}>
                    <div style={{ color: '#888', fontSize: '12px', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}>Live System Telemetry</div>
                    <div style={{ fontSize: '15px', color: message.includes('ALERT') || message.includes('Error') ? '#ff5252' : '#00e676' }}>
                        {message || "Awaiting cryptographic operations..."}
                    </div>
                </div>


                {/* Main Operations Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '30px' }}>


                    {/* UPLOAD CARD */}
                    <div style={{ backgroundColor: '#fff', padding: '35px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ margin: '0 0 25px 0', color: '#1a1a1a', borderBottom: '2px solid #eef2f6', paddingBottom: '15px' }}>🔒 Encrypt & Upload</h3>
                        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600', color: '#333' }}>Target Company</label>
                                <select
                                    value={selectedCompany}
                                    onChange={(e) => setSelectedCompany(Number(e.target.value))}
                                    style={{ width: '100%', padding: '12px 15px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '15px', backgroundColor: '#f8fafc', outline: 'none' }}
                                >
                                    <option value={1}>Apple (Conflict Class: Tech)</option>
                                    <option value={2}>Samsung (Conflict Class: Tech)</option>
                                    <option value={3}>Goldman Sachs (Conflict Class: Finance)</option>
                                </select>
                            </div>


                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600', color: '#333' }}>Select File</label>
                                <input
                                    type="file"
                                    onChange={(e) => setSelectedFile(e.target.files[0])}
                                    required
                                    style={{ width: '100%', padding: '10px', border: '1px dashed #ccc', borderRadius: '6px', backgroundColor: '#f8fafc' }}
                                />
                            </div>


                            <button type="submit" style={{ padding: '14px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '16px', fontWeight: '600', cursor: 'pointer', marginTop: '10px' }}>
                                Secure & Transmit
                            </button>
                        </form>
                    </div>


                    {/* DOWNLOAD CARD */}
                    <div style={{ backgroundColor: '#fff', padding: '35px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ margin: '0 0 25px 0', color: '#1a1a1a', borderBottom: '2px solid #eef2f6', paddingBottom: '15px' }}>🔓 Manual File Extraction</h3>


                        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600', color: '#333' }}>File ID Number</label>
                                <div style={{ display: 'flex', gap: '15px' }}>
                                    <input
                                        type="number"
                                        placeholder="e.g., 1"
                                        value={downloadId}
                                        onChange={(e) => setDownloadId(e.target.value)}
                                        style={{ flex: 1, padding: '12px 15px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '15px', outline: 'none' }}
                                    />
                                    <button
                                        onClick={() => handleDownload(downloadId)}
                                        style={{ padding: '12px 25px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}
                                    >
                                        Extract File
                                    </button>
                                </div>
                            </div>


                            <div style={{ padding: '20px', backgroundColor: '#f8fafc', borderRadius: '8px', borderLeft: '4px solid #f59e0b', marginTop: '10px' }}>
                                <h4 style={{ margin: '0 0 8px 0', color: '#92400e', fontSize: '14px', textTransform: 'uppercase' }}>Testing the Wall</h4>
                                <p style={{ margin: 0, color: '#64748b', fontSize: '14px', lineHeight: '1.5' }}>
                                    If you upload to Apple, your agent is permanently bound to the "Tech" conflict class for Apple. Attempting to extract a Samsung file will trigger an automatic policy violation.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>


                {/* NEW: THE VAULT LEDGER (ROSTER) */}
                <div style={{ backgroundColor: '#fff', padding: '35px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)', marginTop: '30px' }}>
                    <h3 style={{ margin: '0 0 20px 0', color: '#1a1a1a', borderBottom: '2px solid #eef2f6', paddingBottom: '15px' }}>📂 Your Vault Ledger</h3>


                    {localFiles.length === 0 ? (
                        <p style={{ color: '#64748b', textAlign: 'center', padding: '20px 0' }}>No files uploaded in this browser session yet.</p>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <thead>
                                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #eef2f6' }}>
                                        <th style={{ padding: '15px', color: '#333', fontWeight: '600' }}>ID</th>
                                        <th style={{ padding: '15px', color: '#333', fontWeight: '600' }}>Original Filename</th>
                                        <th style={{ padding: '15px', color: '#333', fontWeight: '600' }}>Target Company</th>
                                        <th style={{ padding: '15px', color: '#333', fontWeight: '600' }}>Date Encrypted</th>
                                        <th style={{ padding: '15px', color: '#333', fontWeight: '600', textAlign: 'right' }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {localFiles.map((file, index) => (
                                        <tr key={index} style={{ borderBottom: '1px solid #eee' }}>
                                            <td style={{ padding: '15px', color: '#64748b' }}>#{file.id}</td>
                                            <td style={{ padding: '15px', fontWeight: '500', color: '#0f172a' }}>{file.filename}</td>
                                            <td style={{ padding: '15px' }}>
                                                <span style={{ backgroundColor: '#e0e7ff', color: '#3730a3', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
                                                    {file.companyName}
                                                </span>
                                            </td>
                                            <td style={{ padding: '15px', color: '#64748b', fontSize: '14px' }}>{file.timestamp}</td>
                                            <td style={{ padding: '15px', textAlign: 'right' }}>
                                                <button
                                                    onClick={() => handleDownload(file.id)}
                                                    style={{ padding: '8px 16px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '14px' }}
                                                >
                                                    ↓ Decrypt
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>


            </div>
        </div>
    );
}
