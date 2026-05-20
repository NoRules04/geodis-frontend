import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function ClientsListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: clients, total, page, pages, perPage,
        search, loading, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/clients_paginated');

    const [selected, setSelected] = useState(new Set());

    const allChecked  = clients.length > 0 && selected.size === clients.length;
    const someChecked = selected.size > 0 && !allChecked;
    const toggleAll   = () => setSelected(allChecked ? new Set() : new Set(clients.map(c => c.id_client)));
    const toggleRow   = id => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc'
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    const supprimer = async (client) => {
        if (!window.confirm(t('clients.deleteQuestion', { name: client.nom }))) return;
        try {
            await api.delete(`/api/clients/${client.id_client}`);
            flash('warning', t('clients.deleted'));
            refresh();
        } catch {
            flash('danger', t('clients.deleteError'));
        }
    };

    const deleteSelected = async () => {
        if (!window.confirm(`Supprimer ${selected.size} client(s) sélectionné(s) ?`)) return;
        try {
            await Promise.all([...selected].map(id => api.delete(`/api/clients/${id}`)));
            flash('warning', `${selected.size} client(s) supprimé(s).`);
            setSelected(new Set());
            refresh();
        } catch {
            flash('danger', t('clients.deleteError'));
        }
    };

    return (
        <>
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div className="card px-4 py-2" style={{ borderRadius: 10, minWidth: 120 }}>
                    <div className="text-muted" style={{ fontSize: 12 }}>{t('dashboard.totalClients')}</div>
                    <div style={{ fontSize: 22, fontWeight: 600, color: '#003087' }}>
                        {total}
                    </div>
                </div>
                <div className="d-flex gap-2 align-items-center">
                    {selected.size > 0 && (
                        <button className="btn btn-danger" onClick={deleteSelected}>
                            <i className="bi bi-trash me-1"></i>
                            Supprimer ({selected.size})
                        </button>
                    )}
                    <Link to="/clients/ajouter" className="btn btn-primary">
                        <i className="bi bi-plus-circle"></i> {t('clients.newClient')}
                    </Link>
                </div>
            </div>

            {/* ── Barre de recherche + filtres ─────────────────── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group mb-2">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={(e) => setSearch(e.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('clients.searchPlaceholder')} />
                    {search && (
                        <button className="btn btn-outline-secondary border-start-0" onClick={() => setSearch('')}>
                            <i className="bi bi-x"></i>
                        </button>
                    )}
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="text-muted fw-semibold" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                        <i className="bi bi-funnel me-1"></i>{t('common.filterBy')} :
                    </span>
                    <input type="text"
                           value={filters.pays || ''}
                           onChange={(e) => updateFilters({ pays: e.target.value || undefined })}
                           className="form-control form-control-sm"
                           style={{ minWidth: 130, maxWidth: 180 }}
                           placeholder={t('clientForm.country')} />
                    {(search || Object.values(filters).some(Boolean)) && (
                        <button className="btn btn-sm btn-outline-danger ms-auto"
                                onClick={() => { setSearch(''); clearFilters(); }}>
                            <i className="bi bi-x-circle me-1"></i>{t('common.clearFilters')}
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <Spinner />
            ) : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                        <div className="card-body p-0" style={{ overflowX: 'auto' }}>
                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                    <tr>
                                        <th style={{ width: 36, textAlign: 'center', verticalAlign: 'middle', padding: '0 8px' }}>
                                            <input type="checkbox"
                                                   checked={allChecked}
                                                   ref={el => { if (el) el.indeterminate = someChecked; }}
                                                   onChange={toggleAll}
                                                   style={{ cursor: 'pointer' }} />
                                        </th>
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_client')}>
                                            # <SortIcon column="id_client" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('nom')}>
                                            {t('clientForm.name')} <SortIcon column="nom" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('email')}>
                                            {t('login.email')} <SortIcon column="email" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('clientForm.phone')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('clientForm.address')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center">
                                            {t('sidebar.articles')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">Statut</th>
                                        <th className="pe-4 py-3 text-end">{t('common.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {clients.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="text-center py-5 text-muted">
                                                <i className="bi bi-people" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">
                                                    {search ? t('clients.noResult') : t('clients.noClient')}
                                                </p>
                                            </td>
                                        </tr>
                                    ) : clients.map((c) => (
                                        <tr key={c.id_client} style={{ background: selected.has(c.id_client) ? '#fef2f2' : undefined }}>
                                            <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                                <input type="checkbox"
                                                       checked={selected.has(c.id_client)}
                                                       onChange={() => toggleRow(c.id_client)}
                                                       style={{ cursor: 'pointer' }} />
                                            </td>
                                            <td className="ps-4 fw-bold" style={{ color: '#003087' }}>#{c.id_client}</td>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <div style={{
                                                        width: 32, height: 32, borderRadius: 8,
                                                        background: '#e8f0fe', color: '#003087',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        fontWeight: 700, fontSize: 13
                                                    }}>
                                                        {(c.nom || '?')[0].toUpperCase()}
                                                    </div>
                                                    <span className="fw-semibold">{c.nom}</span>
                                                </div>
                                            </td>
                                            <td className="text-muted">{c.email || '—'}</td>
                                            <td className="text-muted">{c.telephone || '—'}</td>
                                            <td className="text-muted" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {c.adresse || '—'}
                                            </td>
                                            <td className="text-center">
                                                <span className="badge" style={{ background: '#fdf4ff', color: '#7c3aed' }}>
                                                    {c.nb_articles || 0}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="badge px-3 py-2" style={{
                                                    background: '#f0fdf4', color: '#15803d',
                                                    borderRadius: 8, fontSize: 12
                                                }}>
                                                    {t('common.active')}
                                                </span>
                                            </td>
                                            <td className="pe-4 text-end">
                                                <div className="d-flex gap-2 justify-content-end">
                                                    <Link to={`/clients/modifier/${c.id_client}`}
                                                          className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}>
                                                        <i className="bi bi-pencil"></i>
                                                    </Link>
                                                    <button onClick={() => supprimer(c)}
                                                            className="btn btn-sm btn-outline-danger" style={{ borderRadius: 8 }}>
                                                        <i className="bi bi-trash"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <Pagination
                        page={page}
                        perPage={perPage}
                        total={total}
                        pages={pages}
                        onPageChange={setPage}
                        onPerPageChange={setPerPage}
                    />
                </>
            )}
        </>
    );
}
