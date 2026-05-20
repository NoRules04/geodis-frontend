import { useState, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import Chatbot from './Chatbot';
import FlashMessages from './FlashMessages';

export default function Layout() {
    const { t } = useTranslation();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const closeSidebar = useCallback(() => setSidebarOpen(false), []);

    const titles = {
        '/': 'layout.pageTitles.dashboard',
        '/clients': 'layout.pageTitles.clients',
        '/articles': 'layout.pageTitles.articles',
        '/utilisateurs': 'layout.pageTitles.utilisateurs',
        '/entrepots': 'layout.pageTitles.entrepots',
        '/reception': 'layout.pageTitles.reception',
        '/stock': 'layout.pageTitles.stock',
        '/transfert': 'layout.pageTitles.transfert',
        '/rapports': 'layout.pageTitles.rapports'
    };

    const matchKey = Object.keys(titles).find((k) =>
        k === '/' ? location.pathname === '/' : location.pathname.startsWith(k)
    );

    return (
        <>
            {/* Overlay mobile */}
            <div
                className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
                onClick={closeSidebar}
            />

            <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

            <Navbar
                pageTitle={matchKey ? t(titles[matchKey]) : ''}
                onMenuClick={() => setSidebarOpen(true)}
            />
            <div className="main-content">
                <FlashMessages />
                <Outlet />
            </div>
            <Chatbot />
        </>
    );
}
