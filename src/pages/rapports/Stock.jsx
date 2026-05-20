import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function RapportStock() {
    const { t } = useTranslation();
    const { flash } = useFlash();
    const [articles, setArticles] = useState([]);

    const {
        items: stocks, total, page, pages, perPage,
        loading, sortBy, order, filters,
        setPage, setPerPage, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/stock_paginated');

    useEffect(() => {
        api.get('/api/articles')
            .then(a => setArticles(a.data))
            .catch(() => flash('danger', t('common.errorLoading')));
    }, []);

    // Map article par désignation (pour récupérer prix d'achat)
    const articleMap = useMemo(() => {
        const map = {};
        articles.forEach((a) => { map[a.designation] = a; });
        return map;
    }, [articles]);

    // Valeur totale (de la page courante car pagination côté serveur)
    const valeurTotalePage = useMemo(() => {
        return stocks.reduce((sum, s) => {
            const a = articleMap[s.designation];
            return sum + (s.quantite * (a?.prix_achat || 0));
        }, 0);
    }, [stocks, articleMap]);

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc' 
            ? <i className="bi bi-sort-numeric-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-numeric-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    const imprimer = () => window.print();

    return (
        <>
            <div className="d-flex justify-content-between align-items-center mb-4 no-print">
                <Link to="/rapports" className="btn btn-outline-secondary">
                    <i className="bi bi-arrow-left"></i> {t('common.back')}
                </Link>
                <button onClick={imprimer} className="btn btn-outline-primary">
                    <i className="bi bi-printer"></i> {t('common.print')}
                </button>
            </div>

            <h4 style={{ color: '#003087' }} className="mb-4">
                <i className="bi bi-archive"></i> {t('rapports.stock')}
            </h4>

            <div className="mb-4 no-print">
                <div className="card border-0 shadow-sm" style={{ borderRadius: 12 }}>
                    <div className="card-body p-3">
                        <div className="row g-3 align-items-end">
                            <div className="col-md-4">
                                <label className="form-label">Zone</label>
                                <select value={filters.zone || ''}
                                        onChange={(e) => updateFilters({ zone: e.target.value })}
                                        className="form-select">
                                    <option value="">-- {t('rapports.all')} --</option>
                                    <option value="stockage">Stockage</option>
                                    <option value="picking">Picking</option>
                                </select>
                            </div>
                            <div className="col-md-4">
                                <label className="form-label">Statut</label>
                                <select value={filters.statut || ''}
                                        onChange={(e) => updateFilters({ statut: e.target.value })}
                                        className="form-select">
                                    <option value="">-- {t('rapports.all')} --</option>
                                    <option value="libre">Libre</option>
                                    <option value="occupe">Occupé</option>
                                </select>
                            </div>
                            <div className="col-md-4">
                                <button onClick={clearFilters} className="btn btn-outline-danger w-100">
                                    <i className="bi bi-x-circle"></i> {t('common.clear')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-3 mb-4">
                <div className="col-md-4">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#e8f0fe', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#003087' }}>{t('dashboard.totalStockLines').toUpperCase()}</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: '#003087' }}>
                            {total}
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#d1e7dd', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#0f5132' }}>{t('rapports.totalValue').toUpperCase()} (PAGE)</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: '#0f5132' }}>
                            {valeurTotalePage.toFixed(2)} TND
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#f8f9fa', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#888' }}>DATE</div>
                        <div style={{ fontSize: 20, fontWeight: 600 }}>
                            {new Date().toLocaleDateString()}
                        </div>
                    </div>
                </div>
            </div>

            {loading ? <Spinner /> : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                        <div className="card-body p-0" style={{overflowX:'auto'}}>
                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                    <tr>
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('designation')}>
                                            {t('regulation.article')} <SortIcon column="designation" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('code')}>
                                            {t('regulation.lineNumber')} <SortIcon column="code" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">{t('reception.category')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ cursor: 'pointer' }} onClick={() => handleSort('quantite')}>
                                            {t('reception.quantity')} <SortIcon column="quantite" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">Valeur (Page)</th>
                                        <th className="pe-4 py-3">Statut</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stocks.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="text-center py-5 text-muted">
                                                <i className="bi bi-archive" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">{t('common.noItems')}</p>
                                            </td>
                                        </tr>
                                    ) : stocks.map((s) => {
                                        const a = articleMap[s.designation];
                                        const valeur = s.quantite * (a?.prix_achat || 0);
                                        return (
                                            <tr key={s.id_stock}>
                                                <td className="ps-4"><strong>{s.designation}</strong></td>
                                                <td><code>{s.emplacement}</code></td>
                                                <td>
                                                    <span className="badge" style={{
                                                        background: s.zone === 'picking' ? '#fff3cd' : '#e8f0fe',
                                                        color: s.zone === 'picking' ? '#856404' : '#003087'
                                                    }}>
                                                        {s.zone}
                                                    </span>
                                                </td>
                                                <td className="text-center"><strong>{s.quantite}</strong> {s.unite}</td>
                                                <td className="fw-semibold" style={{ color: '#0f5132' }}>{valeur.toFixed(2)} TND</td>
                                                <td className="pe-4">
                                                    <span className={`badge px-3 py-2 ${s.statut === 'occupe' ? 'bg-success' : 'bg-info'}`} style={{ borderRadius: 8 }}>
                                                        {s.statut === 'occupe' ? 'Occupé' : 'Libre'}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="no-print">
                        <Pagination 
                            page={page} 
                            pages={pages} 
                            perPage={perPage} 
                            total={total} 
                            onPageChange={setPage} 
                            onPerPageChange={setPerPage} 
                        />
                    </div>
                </>
            )}
        </>
    );
}
