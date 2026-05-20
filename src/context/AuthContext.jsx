import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Restaurer la session depuis le localStorage
        const stored = localStorage.getItem('geodis_user');
        const token = localStorage.getItem('geodis_token');
        console.log('Auth check - User in storage:', !!stored, 'Token present:', !!token);
        if (stored && token) {
            try {
                setUser(JSON.parse(stored));
                console.log('User restored from storage:', JSON.parse(stored));
            } catch (e) {
                console.error('Error parsing stored user:', e);
                localStorage.removeItem('geodis_user');
                localStorage.removeItem('geodis_token');
            }
        } else {
            console.log('No stored auth data found');
        }
        setLoading(false);
    }, []);

    const login = async (email, password) => {
        console.log('Attempting login for:', email);
        const resp = await api.post('/api/login', { email, password });
        const { token, user: userData } = resp.data;
        console.log('Login successful, storing token and user data');
        localStorage.setItem('geodis_token', token);
        localStorage.setItem('geodis_user', JSON.stringify(userData));
        setUser(userData);
        return userData;
    };

    const logout = () => {
        localStorage.removeItem('geodis_token');
        localStorage.removeItem('geodis_user');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
    return ctx;
}
