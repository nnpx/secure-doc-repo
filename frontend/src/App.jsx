import React from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import { useAuth } from './context/AuthContext';

function App() {
  const { currentUser } = useAuth();

  return (
    <div>
      {currentUser ? <Dashboard /> : <Login />}
    </div>
  );
}

export default App;