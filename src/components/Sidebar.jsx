import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ isOpen, onClose }) {
    const { logout, user } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const isAdmin = user?.role === 'responsable';

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const linkClass = ({ isActive }) =>
        'nav-link' + (isActive ? ' active' : '');

    const handleNavClick = () => {
        if (onClose) onClose();
    };

    return (
        <div className={`sidebar ${isOpen ? 'open' : ''}`}>
            {/* Bouton fermer sur mobile */}
            <button className="sidebar-close-btn" onClick={onClose} aria-label="Fermer">
                ✕
            </button>

            <div className="logo">GEODIS</div>

            {/* Badge rôle */}
            <div className="px-3 mb-2">
                <span style={{
                    fontSize: 11, padding: '2px 8px', borderRadius: 6,
                    background: isAdmin ? '#002060' : '#16a34a',
                    color: '#fff', fontWeight: 600
                }}>
                    {isAdmin ? 'Responsable' : 'Opérateur'}
                </span>
            </div>

            <NavLink to="/" end className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-speedometer2"></i> {t('sidebar.dashboard')}
            </NavLink>

            {/* Référentiel — admin uniquement */}
            {isAdmin && (
                <>
                    <div className="section-title">{t('sidebar.referential')}</div>
                    <NavLink to="/clients" className={linkClass} onClick={handleNavClick}>
                        <i className="bi bi-people"></i> {t('sidebar.clients')}
                    </NavLink>
                    <NavLink to="/utilisateurs" className={linkClass} onClick={handleNavClick}>
                        <i className="bi bi-person-gear"></i> {t('sidebar.users')}
                    </NavLink>
                    <NavLink to="/articles" className={linkClass} onClick={handleNavClick}>
                        <i className="bi bi-box"></i> {t('sidebar.articles')}
                    </NavLink>
                    <NavLink to="/entrepots" className={linkClass} onClick={handleNavClick}>
                        <i className="bi bi-building"></i> {t('sidebar.warehouses')}
                    </NavLink>
                </>
            )}

            {/* Réceptions */}
            <div className="section-title">{t('sidebar.receptionsSection')}</div>
            <NavLink to="/reception" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-file-earmark-text"></i> {t('sidebar.preReception')}
            </NavLink>
            <NavLink to="/receptions" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-box-seam"></i> {t('sidebar.reception')}
            </NavLink>
            <NavLink to="/manipulation-reception" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-clipboard2-check"></i> {t('sidebar.manipulation')}
            </NavLink>

            {/* Stock */}
            <div className="section-title">{t('sidebar.stockSection')}</div>
            <NavLink to="/stock" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-geo-alt"></i> {t('sidebar.placement')}
            </NavLink>
            <NavLink to="/regulation-stock" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-gear-wide-connected"></i> {t('sidebar.regulation')}
            </NavLink>
            <NavLink to="/transfert" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-arrow-left-right"></i> {t('sidebar.transfers')}
            </NavLink>

            {/* Sorties */}
            <div className="section-title">{t('sidebar.sortiesSection')}</div>
            <NavLink to="/sortie" className={linkClass} onClick={handleNavClick}>
                <i className="bi bi-box-arrow-right"></i> {t('sidebar.outgoingOrders')}
            </NavLink>

            {/* Rapports — admin uniquement */}
            {isAdmin && (
                <>
                    <div className="section-title">{t('sidebar.reporting')}</div>
                    <NavLink to="/rapports" className={linkClass} onClick={handleNavClick}>
                        <i className="bi bi-bar-chart"></i> {t('sidebar.reports')}
                    </NavLink>
                </>
            )}

            {/* Déconnexion — collé en bas avec padding suffisant pour scroller */}
            <div style={{ paddingBottom: 70 }}></div>
            <div style={{ position: 'sticky', bottom: 0, background: 'inherit', paddingBottom: 16 }}>
                <a href="#" onClick={(e) => { e.preventDefault(); handleLogout(); }}
                   className="nav-link text-danger">
                    <i className="bi bi-box-arrow-left"></i> {t('sidebar.logout')}
                </a>
            </div>
        </div>
    );
}
