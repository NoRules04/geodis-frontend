import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const { t } = useTranslation();
    const { user, login, logout } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSwitch, setShowSwitch] = useState(false);

    useEffect(() => {
        if (user) setShowSwitch(true);
    }, [user]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(email, password);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || t('login.invalidCredentials'));
        } finally {
            setLoading(false);
        }
    };

    if (showSwitch) {
        return (
            <div className="login-container">
                <div className="card login-card p-4 text-center">
                    <h2 className="logo-title mb-3">GEODIS</h2>
                    <p className="text-muted mb-1">{t('login.alreadyConnected', 'Vous êtes connecté en tant que')}</p>
                    <p className="fw-bold mb-3" style={{ color: '#003087' }}>{user?.nom} ({user?.role})</p>
                    <button className="btn btn-primary mb-2 w-100" onClick={() => navigate('/')}>
                        <i className="bi bi-speedometer2"></i> {t('login.continueTo', 'Continuer vers le tableau de bord')}
                    </button>
                    <button className="btn btn-outline-danger w-100" onClick={() => { logout(); setShowSwitch(false); }}>
                        <i className="bi bi-person-x"></i> {t('login.switchAccount', 'Se connecter avec un autre compte')}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="login-container">
            <div className="card login-card p-4">
                <div className="text-center mb-4">
                    <h2 className="logo-title">GEODIS</h2>
                    <p className="text-muted">{t('login.subtitle')}</p>
                </div>

                {error && (
                    <div className="alert alert-danger">{error}</div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label className="form-label">{t('login.email')}</label>
                        <input type="email" value={email}
                               onChange={(e) => setEmail(e.target.value)}
                               className="form-control"
                               placeholder={t('login.placeholderEmail')} required />
                    </div>
                    <div className="mb-3">
                        <label className="form-label">{t('login.password')}</label>
                        <input type="password" value={password}
                               onChange={(e) => setPassword(e.target.value)}
                               className="form-control"
                               placeholder={t('login.placeholderPassword')} required />
                    </div>
                    <div className="d-grid mt-4">
                        <button type="submit" className="btn btn-geodis"
                                disabled={loading}>
                            {loading ? t('login.signingIn') : t('login.submit')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
