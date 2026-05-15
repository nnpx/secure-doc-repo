import React, { createContext, useState, useContext, useEffect } from 'react';
import { generateRSAKeypair } from '../utils/crypto_engine';

// Define the API URL (matching your FastAPI server)
const API_URL = 'http://127.0.0.1:8000';

// Create the Context
const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null);
    const [privateKey, setPrivateKey] = useState(null);
    const [authError, setAuthError] = useState('');

    // --- REGISTRATION LOGIC ---
    const register = async (username) => {
        setAuthError('');
        try {
            // 1. Generate Zero-Knowledge Keys locally
            console.log("Generating RSA Keys... This might take a second.");
            const keys = generateRSAKeypair();

            // 2. Prepare the Public Key for the Server
            const publicKeyString = JSON.stringify(keys.publicKey);

            // 3. Send to Server (Backend only gets Public Key!)
            const formData = new FormData();
            formData.append('username', username);
            formData.append('public_key', publicKeyString);

            const response = await fetch(`${API_URL}/register`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || "Registration failed");
            }

            const data = await response.json();

            // 4. Save Private Key to Local Storage (Option B)
            // We tie it to the username so multiple users can test on the same browser
            localStorage.setItem(`${username}_privateKey`, JSON.stringify(keys.privateKey));

            // Auto-login after registration
            setCurrentUser({ id: data.user_id, username });
            setPrivateKey(keys.privateKey);

            return true;
        } catch (err) {
            setAuthError(err.message);
            return false;
        }
    };

    // --- LOGIN LOGIC ---
    const login = async (username) => {
        setAuthError('');
        try {
            // 1. Authenticate with Server
            const formData = new FormData();
            formData.append('username', username);

            const response = await fetch(`${API_URL}/login`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error("User not found.");
            }

            const data = await response.json();

            // 2. Retrieve Private Key from Local Storage
            const savedPrivateKey = localStorage.getItem(`${username}_privateKey`);

            if (!savedPrivateKey) {
                throw new Error("Login successful, but your Private Key is missing from this browser! You cannot decrypt files.");
            }

            // 3. Set Application State
            setCurrentUser({ id: data.user_id, username: data.username });
            setPrivateKey(JSON.parse(savedPrivateKey));

            return true;
        } catch (err) {
            setAuthError(err.message);
            return false;
        }
    };

    // --- LOGOUT LOGIC ---
    const logout = () => {
        setCurrentUser(null);
        setPrivateKey(null);
        setAuthError('');
    };

    return (
        <AuthContext.Provider value={{ currentUser, privateKey, authError, register, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

// Custom Hook to make using the context easier in other components
export const useAuth = () => {
    return useContext(AuthContext);
};