/**
 * Auth context — manages current user role and patient/doctor ID.
 * Simplified for demo — no real auth backend.
 */
import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState({
    role: null, // patient | doctor | caretaker | null
    patientId: null,
    name: 'Demo User',
  });

  const switchRole = (role) => {
    setUser((prev) => ({ ...prev, role }));
  };

  const setPatientId = (id) => {
    setUser((prev) => ({ ...prev, patientId: id }));
  };

  const logout = () => {
    setUser({ role: null, patientId: null, name: 'Demo User' });
  };

  return (
    <AuthContext.Provider value={{ user, setUser, switchRole, setPatientId, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
