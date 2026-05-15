import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';


export default function Login() {
    const { login, register, authError } = useAuth();
    const [username, setUsername] = useState('');
    const [isRegistering, setIsRegistering] = useState(false);
    const [loading, setLoading] = useState(false);


    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        if (isRegistering) {
            await register(username);
        } else {
            await login(username);
        }
        setLoading(false);
    };


    return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef2f6', fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}>
            <div style={{ background: '#ffffff', padding: '50px 40px', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.08)', width: '100%', maxWidth: '450px', textAlign: 'center' }}>


                <h2 style={{ margin: '0 0 10px 0', color: '#1a1a1a', fontSize: '28px' }}>Doc Repo Vault</h2>
                <p style={{ color: '#666', marginBottom: '30px', fontSize: '15px' }}>
                    {isRegistering ? "Generate your Zero-Knowledge Keys" : "Access your secure files"}
                </p>


                {authError && (
                    <div style={{ background: '#ffebee', color: '#c62828', padding: '12px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px', border: '1px solid #ffcdd2' }}>
                        {authError}
                    </div>
                )}


                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div style={{ textAlign: 'left' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600', color: '#333' }}>Agent Identity</label>
                        <input
                            type="text"
                            placeholder="Enter Username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            style={{ width: '100%', padding: '12px 15px', borderRadius: '6px', border: '1px solid #ccc', boxSizing: 'border-box', fontSize: '15px', outline: 'none' }}
                        />
                    </div>


                    <button type="submit" disabled={loading} style={{ padding: '14px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '16px', fontWeight: '600', cursor: loading ? 'not-allowed' : 'pointer', transition: 'background 0.2s', marginTop: '10px' }}>
                        {loading ? "Processing Math..." : (isRegistering ? "Register & Generate Keys" : "Login to Vault")}
                    </button>
                </form>


                <div style={{ marginTop: '30px', paddingTop: '20px', borderTop: '1px solid #eee' }}>
                    <button
                        onClick={() => setIsRegistering(!isRegistering)}
                        style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '14px', fontWeight: '600', cursor: 'pointer', textDecoration: 'underline' }}
                    >
                        {isRegistering ? "Already have a vault? Login." : "New agent? Register here."}
                    </button>
                </div>
            </div>
        </div>
    );
}
