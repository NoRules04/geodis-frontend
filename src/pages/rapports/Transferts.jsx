import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function RapportTransferts() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: transferts, total, page, pages, perPage,
        loading, sortBy, order, filters,
        setPage, setPerPage, handleSort, updateFilters, clearFilters
    } = usePagination('/api/transferts_paginated');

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
                <i className="bi bi-arrow-left-right"></i> {t('rapports.transferts')}
            </h4>

            <div className="mb-4 no-print">
                <div className="card border-0 shadow-sm" style={{ borderRadius: 12 }}>
                    <div className="card-body p-3">
                        <div className="row g-3 align-items-end">
                            <div className="col-md-6">
                                <label className="form-label">Statut</label>
                                <select value={filters.statut || ''}
                                        onChange={(e) => updateFilters({ statut: e.target.value })}
                                        className="form-select">
                                    <option value="">-- {t('rapports.all')} --</option>
                                    <option value="en_cours">{t('transfert.en_cours') || 'En cours'}</option>
                                    <option value="termine">{t('transfert.termine') || 'Terminé'}</option>
                                    <option value="annule">{t('transfert.annule') || 'Annulé'}</option>
                                </select>
                            </div>
                            <div className="col-md-6">
                                <button onClick={clearFilters} className="btn btn-outline-danger w-100">
                                    <i className="bi bi-x-circle"></i> {t('common.clear')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-3 mb-4">
                <div className="col-md-6">
                    <div className="card p-3 border-0 shadow-sm" style={{ background: '#e8f0fe', borderRadius: 10 }}>
                        <div style={{ fontSize: 11, color: '#003087' }}>{t('rapports.all').toUpperCase()}</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: '#003087' }}>
                            {total}
                        </div>
                    </div>
                </div>
                <div className="col-md-6">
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
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('date')}>
                                            Date <SortIcon column="date" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('designation')}>
                                            {t('regulation.article')} <SortIcon column="designation" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">De</th>
                                        <th className="py-3 text-muted fw-semibold">Vers</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ cursor: 'pointer' }} onClick={() => handleSort('quantite')}>
                                            {t('reception.quantity')} <SortIcon column="quantite" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">{t('regulation.reason')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('sidebar.users')}</th>
                                        <th className="pe-4 py-3">Statut</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transferts.length === 0 ? (
                                        <tr>
                                            <td colSpan="8" className="text-center py-5 text-muted">
                                                <i className="bi bi-arrow-left-right" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">{t('common.noItems')}</p>
                                            </td>
                                        </tr>
                                    ) : transferts.map((t_item) => (
                                        <tr key={t_item.id_transfert}>
                                            <td className="ps-4" style={{ fontSize: 12, color: '#888' }}>
                                                {t_item.date_transfert
                                                    ? new Date(t_item.date_transfert).toLocaleString()
                                                    : '—'}
                                            </td>
                                            <td><strong>{t_item.article_designation}</strong></td>
                                            <td><code style={{ color: '#dc3545' }}>{t_item.emplacement_source}</code></td>
                                            <td><code style={{ color: '#28a745' }}>{t_item.emplacement_dest}</code></td>
                                            <td className="text-center"><strong>{t_item.quantite}</strong> {t_item.unite}</td>
                                            <td style={{ fontSize: 13 }}>{t_item.motif || '—'}</td>
                                            <td style={{ fontSize: 13 }}>{t_item.utilisateur_nom || '—'}</td>
                                            <td className="pe-4">
                                                <span className={`badge px-3 py-2 ${
                                                    t_item.statut === 'termine' ? 'bg-success' :
                                                    t_item.statut === 'en_cours' ? 'bg-warning text-dark' : 'bg-danger'
                                                }`} style={{ borderRadius: 8 }}>
                                                    {t_item.statut === 'termine' ? t('rapports.completed') :
                                                     t_item.statut === 'en_cours' ? 'En cours' : 'Annulé'}
                                                </span>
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
