import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
    Chart, CategoryScale, LinearScale, PointElement, LineElement,
    BarElement, ArcElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import api from '../services/api';
import Spinner from '../components/Spinner';

Chart.register(
    CategoryScale, LinearScale, PointElement, LineElement,
    BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

// ── Composant carte alerte ────────────────────────────────────────────────────
function AlertRow({ alerte, t }) {
    const navigate = useNavigate();
    const isInfo   = alerte.niveau === 'info';
    const isCrit   = alerte.niveau === 'critique';

    const barColor  = isCrit ? '#dc3545' : isInfo ? '#3b82f6' : '#f59e0b';
    const bgColor   = isCrit ? '#fff5f5' : isInfo ? '#eff6ff' : '#fffdf0';
    const textColor = isCrit ? '#dc3545' : isInfo ? '#1d4ed8' : '#92400e';
    const pct       = alerte.seuil > 0
        ? Math.min(100, Math.round((alerte.stock_total / alerte.seuil) * 100))
        : 0;

    return (
        <div style={{ background: bgColor, borderRadius: 10, padding: '10px 14px',
                      borderLeft: `3px solid ${barColor}` }}>
            <div className="d-flex align-items-start justify-content-between gap-2">
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2 mb-1">
                        <span className="badge" style={{ background: barColor, fontSize: 10 }}>
                            {isCrit ? '🚨 CRITIQUE' : isInfo ? 'ℹ️ NON CONFIGURÉ' : '⚠️ ALERTE'}
                        </span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>{alerte.client}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13, color: '#1e293b',
                                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {alerte.article}
                    </div>
                    {isInfo ? (
                        <div style={{ fontSize: 12, color: textColor, marginTop: 4 }}>
                            Stock vide · Aucun seuil configuré sur cet article
                        </div>
                    ) : (
                        <>
                            <div className="d-flex align-items-center gap-3 mt-1" style={{ fontSize: 12 }}>
                                <span style={{ color: textColor, fontWeight: 700 }}>
                                    {t('dashboard.alertsStock')} : <strong>{alerte.stock_total} {alerte.unite}</strong>
                                </span>
                                <span style={{ color: '#64748b' }}>
                                    {t('dashboard.alertsThreshold')} : {alerte.seuil} {alerte.unite}
                                </span>
                            </div>
                            <div style={{ marginTop: 6, height: 5, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ width: `${pct}%`, height: '100%', background: barColor,
                                              borderRadius: 3, transition: 'width 0.4s ease' }} />
                            </div>
                            <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{pct}% du seuil</div>
                        </>
                    )}
                </div>
                <button
                    className="btn btn-sm flex-shrink-0"
                    style={{ borderRadius: 8, fontSize: 11, background: barColor, color: '#fff', border: 'none' }}
                    onClick={() => navigate(isInfo ? '/articles' : '/regulation-stock')}>
                    <i className={`bi ${isInfo ? 'bi-pencil' : 'bi-sliders'} me-1`}></i>
                    {isInfo ? 'Configurer' : t('dashboard.alertsRegulate')}
                </button>
            </div>
        </div>
    );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function Dashboard() {
    const { t } = useTranslation();
    const [data, setData] = useState({
        nb_clients: 0, nb_articles: 0, nb_receptions: 0, nb_stock: 0,
        graphique_mois: { labels: [], values: [] }
    });
    const [alertes,       setAlertes]       = useState([]);
    const [alertsExpanded,setAlertsExpanded]= useState(true);
    const [alertsLoading, setAlertsLoading] = useState(false);
    const [topStocks,     setTopStocks]     = useState([]);
    const [categories,    setCategories]    = useState({ labels: [], values: [] });
    const [loading,       setLoading]       = useState(true);
    const [lastRefresh,   setLastRefresh]   = useState(null);

    const loadAlertes = useCallback(async () => {
        setAlertsLoading(true);
        try {
            const r = await api.get('/api/alertes');
            setAlertes(r.data.alertes || []);
            setLastRefresh(new Date());
        } catch {
            // silencieux
        } finally {
            setAlertsLoading(false);
        }
    }, []);

    useEffect(() => {
        const load = async () => {
            try {
                const [dashResp, stockResp, articlesResp] = await Promise.all([
                    api.get('/api/dashboard'),
                    api.get('/api/stock'),
                    api.get('/api/articles')
                ]);
                setData(dashResp.data);

                const attendusResp = await api.get('/api/attendus_paginated?per_page=10000');
                const ongoingAttendus = attendusResp.data.items.filter(a => a.statut === 'partiel').length;
                setData(prev => ({ ...prev, nb_receptions: ongoingAttendus }));

                const aggMap = {};
                stockResp.data.forEach((s) => {
                    aggMap[s.designation] = (aggMap[s.designation] || 0) + s.quantite;
                });
                const top = Object.entries(aggMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
                setTopStocks(top);

                const articleMap = {};
                articlesResp.data.forEach((a) => {
                    articleMap[a.designation] = a.categorie || t('common.noItems');
                });
                const catAgg = {};
                stockResp.data.forEach((s) => {
                    const cat = articleMap[s.designation] || t('common.noItems');
                    catAgg[cat] = (catAgg[cat] || 0) + s.quantite;
                });
                setCategories({
                    labels: Object.keys(catAgg),
                    values: Object.values(catAgg)
                });
            } catch (err) {
                console.error('Erreur dashboard:', err);
            } finally {
                setLoading(false);
            }
        };
        load();
        loadAlertes();
        // Refresh alertes toutes les 2 minutes
        const interval = setInterval(loadAlertes, 120_000);
        return () => clearInterval(interval);
    }, []);

    if (loading) return <Spinner />;

    const nbCritique = alertes.filter(a => a.niveau === 'critique').length;
    const nbAlerte   = alertes.filter(a => a.niveau === 'alerte').length;

    const lineData = {
        labels: data.graphique_mois?.labels || [],
        datasets: [{
            label: t('dashboard.receptionsLast6Months'),
            data: data.graphique_mois?.values || [],
            borderColor: '#003087',
            backgroundColor: 'rgba(0,48,135,0.1)',
            borderWidth: 2, fill: true, tension: 0.4,
            pointBackgroundColor: '#003087'
        }]
    };

    const doughnutData = {
        labels: categories.labels.length ? categories.labels : [t('common.noItems')],
        datasets: [{
            data: categories.values.length ? categories.values : [1],
            backgroundColor: ['#003087', '#0066cc', '#0099cc', '#00cc99', '#ffc107', '#dc3545'],
            borderWidth: 2, borderColor: '#fff'
        }]
    };

    const barData = {
        labels: topStocks.length ? topStocks.map((t) => t[0]) : [t('common.noItems')],
        datasets: [{
            label: t('dashboard.totalStockLines'),
            data: topStocks.length ? topStocks.map((t) => t[1]) : [0],
            backgroundColor: ['#003087', '#0066cc', '#0099cc', '#00cc99', '#ffc107'],
            borderRadius: 6
        }]
    };

    return (
        <>
            {/* ── Cartes statistiques ───────────────────────────────────── */}
            <div className="row g-4 mb-4">
                <div className="col-md-3">
                    <Link to="/clients" style={{ textDecoration: 'none' }}>
                        <div className="card text-white h-100" style={{ background: '#003087', borderRadius: 12 }}>
                            <div className="card-body">
                                <h6 className="card-title opacity-75">{t('dashboard.totalClients')}</h6>
                                <h2 className="card-text">{data.nb_clients}</h2>
                                <i className="bi bi-people" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                            </div>
                        </div>
                    </Link>
                </div>
                <div className="col-md-3">
                    <Link to="/articles" style={{ textDecoration: 'none' }}>
                        <div className="card text-white h-100" style={{ background: '#0066cc', borderRadius: 12 }}>
                            <div className="card-body">
                                <h6 className="card-title opacity-75">{t('dashboard.totalArticles')}</h6>
                                <h2 className="card-text">{data.nb_articles}</h2>
                                <i className="bi bi-box" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                            </div>
                        </div>
                    </Link>
                </div>
                <div className="col-md-3">
                    <Link to="/reception" style={{ textDecoration: 'none' }}>
                        <div className="card text-white h-100" style={{ background: '#0099cc', borderRadius: 12 }}>
                            <div className="card-body">
                                <h6 className="card-title opacity-75">{t('dashboard.ongoingAttendus')}</h6>
                                <h2 className="card-text">{data.nb_receptions}</h2>
                                <i className="bi bi-truck" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                            </div>
                        </div>
                    </Link>
                </div>
                <div className="col-md-3">
                    <Link to="/stock" style={{ textDecoration: 'none' }}>
                        <div className="card text-white h-100" style={{ background: '#00cc99', borderRadius: 12 }}>
                            <div className="card-body">
                                <h6 className="card-title opacity-75">{t('dashboard.totalStockLines')}</h6>
                                <h2 className="card-text">{data.nb_stock}</h2>
                                <i className="bi bi-archive" style={{ fontSize: '2rem', opacity: 0.3 }}></i>
                            </div>
                        </div>
                    </Link>
                </div>
            </div>

            {/* ── Panel alertes stock ───────────────────────────────────── */}
            <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 14 }}>
                {/* En-tête panel */}
                <div className="d-flex align-items-center justify-content-between px-4 py-3"
                     style={{ cursor: 'pointer', borderBottom: alertsExpanded ? '1px solid #f1f5f9' : 'none' }}
                     onClick={() => setAlertsExpanded(v => !v)}>
                    <div className="d-flex align-items-center gap-3">
                        <div style={{ width: 36, height: 36, borderRadius: 10,
                                      background: nbCritique > 0 ? '#fee2e2' : nbAlerte > 0 ? '#fef3c7' : '#f0fdf4',
                                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <i className={`bi ${nbCritique > 0 ? 'bi-exclamation-triangle-fill text-danger' : nbAlerte > 0 ? 'bi-bell-fill text-warning' : 'bi-check-circle-fill text-success'}`}
                               style={{ fontSize: 17 }}></i>
                        </div>
                        <div>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>
                                {t('dashboard.alertsTitle')}
                            </div>
                            <div className="d-flex gap-2 mt-1">
                                {nbCritique > 0 && (
                                    <span className="badge" style={{ background: '#fee2e2', color: '#dc3545', fontSize: 11 }}>
                                        🚨 {t('dashboard.alertsCritique', { count: nbCritique })}
                                    </span>
                                )}
                                {nbAlerte > 0 && (
                                    <span className="badge" style={{ background: '#fef3c7', color: '#92400e', fontSize: 11 }}>
                                        ⚠️ {t('dashboard.alertsAlerte', { count: nbAlerte })}
                                    </span>
                                )}
                                {alertes.length === 0 && (
                                    <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', fontSize: 11 }}>
                                        ✅ {t('dashboard.alertsNone')}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                        {lastRefresh && (
                            <span style={{ fontSize: 11, color: '#94a3b8' }}>
                                {lastRefresh.toLocaleTimeString()}
                            </span>
                        )}
                        <button
                            className="btn btn-sm btn-outline-secondary"
                            style={{ borderRadius: 8, fontSize: 11 }}
                            onClick={e => { e.stopPropagation(); loadAlertes(); }}>
                            <i className={`bi bi-arrow-clockwise ${alertsLoading ? 'spin' : ''}`}></i>
                        </button>
                        <i className={`bi ${alertsExpanded ? 'bi-chevron-up' : 'bi-chevron-down'} text-muted`}></i>
                    </div>
                </div>

                {/* Corps panel */}
                {alertsExpanded && (
                    <div className="p-3">
                        {alertsLoading && alertes.length === 0 ? (
                            <div className="text-center py-3 text-muted" style={{ fontSize: 13 }}>
                                <span className="spinner-border spinner-border-sm me-2" />
                                Chargement...
                            </div>
                        ) : alertes.length === 0 ? (
                            <div className="text-center py-4 text-muted">
                                <i className="bi bi-check-circle-fill text-success" style={{ fontSize: 32 }}></i>
                                <div style={{ marginTop: 8, fontSize: 13 }}>{t('dashboard.alertsNone')}</div>
                            </div>
                        ) : (
                            <>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 10 }}>
                                    {alertes.map(a => (
                                        <AlertRow key={a.id_article} alerte={a} t={t} />
                                    ))}
                                </div>
                                <div className="text-end mt-3">
                                    <Link to="/regulation-stock"
                                          className="btn btn-sm btn-outline-primary"
                                          style={{ borderRadius: 8, fontSize: 12 }}>
                                        <i className="bi bi-arrow-right me-1"></i>
                                        {t('dashboard.alertsShowAll')}
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* ── Graphiques ────────────────────────────────────────────── */}
            <div className="row g-4 mb-4">
                <div className="col-md-8">
                    <div className="card" style={{ borderRadius: 12 }}>
                        <div className="card-body p-4">
                            <h6 style={{ color: '#003087' }} className="mb-3">
                                <i className="bi bi-graph-up"></i> {t('dashboard.receptionsLast6Months')}
                            </h6>
                            <div style={{ height: 220 }}>
                                <Line data={lineData} options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
                                }} />
                            </div>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card" style={{ borderRadius: 12 }}>
                        <div className="card-body p-4">
                            <h6 style={{ color: '#003087' }} className="mb-3">
                                <i className="bi bi-pie-chart"></i> {t('dashboard.stockByCategory')}
                            </h6>
                            <div style={{ height: 220 }}>
                                <Doughnut data={doughnutData} options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
                                }} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4">
                <div className="col-md-12">
                    <div className="card" style={{ borderRadius: 12 }}>
                        <div className="card-body p-4">
                            <h6 style={{ color: '#003087' }} className="mb-3">
                                <i className="bi bi-bar-chart"></i> {t('dashboard.top5ArticlesInStock')}
                            </h6>
                            <div style={{ height: 200 }}>
                                <Bar data={barData} options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    plugins: { legend: { display: false } },
                                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
                                }} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
