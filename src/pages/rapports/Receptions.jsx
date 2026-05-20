import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function RapportReceptions() {
    const { t } = useTranslation();
    const { flash } = useFlash();
    const [dateDebut, setDateDebut] = useState('');
    const [dateFin, setDateFin] = useState('');

    const {
        items: attendus, total, page, pages, perPage,
        loading, sortBy, order, filters,
        setPage, setPerPage, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/attendus_paginated', { 
        statut: 'recu', // Par défaut on montre les reçus dans le rapport
        date_debut: dateDebut,
        date_fin: dateFin
    });

    const totalArticles = useMemo(() => {
        return attendus.reduce((sum, a) =>
            sum + (a.details || []).reduce((s, d) => s + (d.quantite_attendue || 0), 0), 0);
    }, [attendus]);

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc' 
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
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
                <i className="bi bi-truck"></i> {t('rapports.receptions')}
            </h4>

            <div className="card mb-4 no-print" style={{ borderRadius: 12 }}>
                <div className="card-body p-3">
                    <div className="row g-3 align-items-end">
                        <div className="col-md-3">
                            <label className="form-label">{t('rapports.startDate')}</label>
                            <input type="date" value={dateDebut}
                                   onChange={(e) => setDateDebut(e.target.value)}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('rapports.endDate')}</label>
                            <input type="date" value={dateFin}
                                   onChange={(e) => setDateFin(e.target.value)}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">Statut</label>
                            <select value={filters.statut || 'recu'}
                                    onChange={(e) => updateFilters({ statut: e.target.value })}
                                    className="form-select">
                                <option value="recu">{t('layout.pageTitles.reception')}</option>
                                <option value="partiel">{t('dashboard.ongoingAttendus')}</option>
                                <option value="">{t('rapports.all')}</option>
                            </select>
                        </div>
                        <div className="col-md-3">
                            <button onClick={() => { setDateDebut(''); setDateFin(''); clearFilters(); }}
                                    className="btn btn-outline-danger w-100">
                                <i className="bi bi-x-circle"></i> {t('common.clear')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-3 mb-4">
                <div className="col-md-4">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#e8f0fe', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#003087' }}>{t('sidebar.receptions').toUpperCase()}</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: '#003087' }}>
                            {total}
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#d1e7dd', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#0f5132' }}>{t('sidebar.articles').toUpperCase()} (PAGE)</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: '#0f5132' }}>
                            {totalArticles}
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
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_attendu')}>
                                            # <SortIcon column="id_attendu" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('reception.client')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('num_dossier')}>
                                            {t('reception.file')} <SortIcon column="num_dossier" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('date_attendue')}>
                                            {t('reception.expectedDate')} <SortIcon column="date_attendue" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center">
                                            {t('sidebar.articles')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">Statut</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {attendus.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="text-center py-5 text-muted">
                                                <i className="bi bi-truck" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">{t('common.noItems')}</p>
                                            </td>
                                        </tr>
                                    ) : attendus.map((a) => (
                                        <tr key={a.id_attendu}>
                                            <td className="ps-4 fw-bold" style={{ color: '#003087' }}>#{a.id_attendu}</td>
                                            <td><strong>{a.client_nom}</strong></td>
                                            <td>{a.num_dossier || '—'}</td>
                                            <td>{a.date_attendue}</td>
                                            <td className="text-center">
                                                <span className="badge" style={{ background: '#fdf4ff', color: '#7c3aed' }}>
                                                    {(a.details || []).length} art.
                                                </span>
                                            </td>
                                            <td>
                                                {a.statut === 'recu' ? (
                                                    <span className="badge bg-success px-3 py-2" style={{ borderRadius: 8 }}>{t('layout.pageTitles.reception')}</span>
                                                ) : (
                                                    <span className="badge bg-primary px-3 py-2" style={{ borderRadius: 8 }}>{t('dashboard.ongoingAttendus')}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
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
