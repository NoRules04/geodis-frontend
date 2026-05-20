import axios from 'axios';

// En dev, Vite proxie /api vers Flask (voir vite.config.js)
// En prod, on utilise VITE_API_URL
const API_URL = import.meta.env.PROD
    ? (import.meta.env.VITE_API_URL || 'http://localhost:5000')
    : '';

const api = axios.create({
    baseURL: API_URL,
    timeout: 15000
});

// Intercepteur : ajoute le JWT à toutes les requêtes
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('geodis_token');
    console.log('API Request:', config.method?.toUpperCase(), config.url, 'Token present:', !!token);
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Intercepteur : si 401, on déconnecte
api.interceptors.response.use(
    (response) => {
        console.log('API Response:', response.status, response.config.url,
                   response.data ? (Array.isArray(response.data) ? `Array[${response.data.length}]` : 'Has data') : 'No data');
        return response;
    },
    (error) => {
        console.error('API Error:', error.response?.status, error.response?.statusText,
                     error.response?.data || error.message, 'URL:', error.config?.url);

        if (error.response && error.response.status === 401) {
            console.warn('Authentication error - clearing session');
            localStorage.removeItem('geodis_token');
            localStorage.removeItem('geodis_user');
            // Redirection vers login si on n'y est pas déjà
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
