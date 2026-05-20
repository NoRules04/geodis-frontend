import { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function Navbar({ pageTitle, onMenuClick }) {
    const { user }          = useAuth();
    const { t, i18n }       = useTranslation();
    const navigate          = useNavigate();
    const [alertes,     setAlertes]     = useState([]);
    const [bellOpen,    setBellOpen]    = useState(false);
    const bellRef = useRef(null);

    const changeLanguage = (lng) => i18n.changeLanguage(lng);

    const loadAlertes = async () => {
        try {
            const r = await api.get('/api/alertes');
            setAlertes(r.data.alertes || []);
        } catch {
            // silencieux si non connecté ou erreur réseau
        }
    };

    useEffect(() => {
        loadAlertes();
        const iv = setInterval(loadAlertes, 120_000);
        return () => clearInterval(iv);
    }, []);

    // Fermer le dropdown cloche en cliquant en dehors
    useEffect(() => {
        const handler = (e) => {
            if (bellRef.current && !bellRef.current.contains(e.target)) {
                setBellOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const nbCritique = alertes.filter(a => a.niveau === 'critique').length;
    const nbAlerte   = alertes.filter(a => a.niveau === 'alerte').length;
    const nbInfo     = alertes.filter(a => a.niveau === 'info').length;
    const nbTotal    = alertes.length;

    const badgeColor = nbCritique > 0 ? '#dc3545' : nbAlerte > 0 ? '#f59e0b' : '#3b82f6';

    return (
        <div className="navbar-top d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-2">
                <button className="hamburger-btn" onClick={onMenuClick} aria-label="Menu">
                    <i className="bi bi-list"></i>
                </button>
                <span style={{ fontWeight: 500, color: '#003087' }}>
                    {pageTitle}
                </span>
            </div>

            <div className="d-flex align-items-center gap-2">
                {/* Sélecteur langue */}
                <div className="btn-group btn-group-sm" role="group" aria-label={t('navbar.language')}>
                    <button type="button"
                            className={`btn btn-outline-secondary ${i18n.language === 'fr' ? 'active' : ''}`}
                            onClick={() => changeLanguage('fr')}>
                        FR
                    </button>
                    <button type="button"
                            className={`btn btn-outline-secondary ${i18n.language === 'en' ? 'active' : ''}`}
                            onClick={() => changeLanguage('en')}>
                        EN
                    </button>
                </div>

                {/* Cloche alertes */}
                <div ref={bellRef} style={{ position: 'relative' }}>
                    <button
                        className="btn btn-sm"
                        style={{ borderRadius: 8, background: 'transparent', border: 'none',
                                 padding: '4px 8px', position: 'relative' }}
                        title={t('navbar.alerts')}
                        onClick={() => setBellOpen(v => !v)}>
                        <i className="bi bi-bell-fill"
                           style={{ fontSize: 18, color: nbTotal > 0 ? badgeColor : '#94a3b8' }}></i>
                        {nbTotal > 0 && (
                            <span style={{
                                position: 'absolute', top: 0, right: 0,
                                background: badgeColor, color: '#fff',
                                borderRadius: '50%', width: 17, height: 17,
                                fontSize: 10, fontWeight: 700,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                lineHeight: 1, border: '2px solid #fff',
                            }}>
                                {nbTotal > 9 ? '9+' : nbTotal}
                            </span>
                        )}
                    </button>

                    {/* Dropdown alertes */}
                    {bellOpen && (
                        <div style={{
                            position: 'absolute', top: 'calc(100% + 6px)', right: 0,
                            width: 340, maxHeight: 420, overflowY: 'auto',
                            background: '#fff', borderRadius: 12,
                            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                            zIndex: 9999, border: '1px solid #e2e8f0'
                        }}>
                            {/* En-tête dropdown */}
                            <div className="d-flex align-items-center justify-content-between px-3 py-2"
                                 style={{ borderBottom: '1px solid #f1f5f9', background: '#f8fafc',
                                          borderRadius: '12px 12px 0 0' }}>
                                <span style={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>
                                    {t('navbar.alerts')}
                                </span>
                                <div className="d-flex gap-1">
                                    {nbCritique > 0 && (
                                        <span className="badge" style={{ background: '#fee2e2', color: '#dc3545', fontSize: 10 }}>
                                            🚨 {nbCritique}
                                        </span>
                                    )}
                                    {nbAlerte > 0 && (
                                        <span className="badge" style={{ background: '#fef3c7', color: '#92400e', fontSize: 10 }}>
                                            ⚠️ {nbAlerte}
                                        </span>
                                    )}
                                    {nbInfo > 0 && (
                                        <span className="badge" style={{ background: '#dbeafe', color: '#1d4ed8', fontSize: 10 }}>
                                            ℹ️ {nbInfo}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Liste alertes */}
                            {alertes.length === 0 ? (
                                <div className="text-center py-4 text-muted" style={{ fontSize: 13 }}>
                                    <i className="bi bi-check-circle-fill text-success" style={{ fontSize: 24, display: 'block', marginBottom: 6 }}></i>
                                    {t('dashboard.alertsNone')}
                                </div>
                            ) : (
                                <div className="p-2 d-flex flex-column gap-1">
                                    {alertes.map(a => {
                                        const isCrit = a.niveau === 'critique';
                                        const isInfo = a.niveau === 'info';
                                        const color  = isCrit ? '#dc3545' : isInfo ? '#3b82f6' : '#f59e0b';
                                        const bg     = isCrit ? '#fff5f5' : isInfo ? '#eff6ff' : '#fffdf0';
                                        return (
                                            <div key={a.id_article}
                                                 style={{ background: bg, borderRadius: 8, padding: '8px 10px',
                                                          borderLeft: `3px solid ${color}` }}>
                                                <div className="d-flex align-items-center justify-content-between gap-2">
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <div style={{ fontWeight: 600, fontSize: 12, color: '#1e293b',
                                                                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {a.article}
                                                        </div>
                                                        <div style={{ fontSize: 11, color: '#64748b' }}>
                                                            {isInfo
                                                                ? <span style={{ color: '#3b82f6' }}>Stock vide · Aucun seuil configuré</span>
                                                                : <>{a.client} · {t('dashboard.alertsStock')} : <strong style={{ color }}>{a.stock_total}</strong> / {a.seuil} {a.unite}</>
                                                            }
                                                        </div>
                                                    </div>
                                                    <span className="badge" style={{
                                                        background: isCrit ? '#fee2e2' : isInfo ? '#dbeafe' : '#fef3c7',
                                                        color, fontSize: 9, flexShrink: 0
                                                    }}>
                                                        {isCrit ? '🚨' : isInfo ? 'ℹ️' : '⚠️'}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Pied dropdown */}
                            <div style={{ borderTop: '1px solid #f1f5f9', padding: '8px 12px',
                                          borderRadius: '0 0 12px 12px', background: '#f8fafc' }}>
                                <button
                                    className="btn btn-sm w-100"
                                    style={{ borderRadius: 8, background: '#003087', color: '#fff',
                                             fontSize: 12, border: 'none' }}
                                    onClick={() => { setBellOpen(false); navigate('/regulation-stock'); }}>
                                    <i className="bi bi-sliders me-1"></i>
                                    {t('dashboard.alertsShowAll')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <span className="user-badge">
                    <i className="bi bi-person-circle"></i> {user?.nom}
                </span>
            </div>
        </div>
    );
}
