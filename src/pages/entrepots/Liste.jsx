import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function EntrepotsListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: entrepots, total, page, pages, perPage,
        search, loading, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/entrepots_paginated');

    const [selected, setSelected] = useState(new Set());

    const allChecked  = entrepots.length > 0 && selected.size === entrepots.length;
    const someChecked = selected.size > 0 && !allChecked;
    const toggleAll   = () => setSelected(allChecked ? new Set() : new Set(entrepots.map(e => e.id_entrepot)));
    const toggleRow   = id => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc'
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    const supprimer = async (e) => {
        if (!window.confirm(t('common.deleteQuestion', { name: e.nom }))) return;
        try {
            await api.delete(`/api/entrepots/${e.id_entrepot}`);
            flash('warning', t('common.deleted'));
            refresh();
        } catch {
            flash('danger', t('common.deleteError'));
        }
    };

    const deleteSelected = async () => {
        if (!window.confirm(`Supprimer ${selected.size} entrepôt(s) sélectionné(s) ?`)) return;
        try {
            await Promise.all([...selected].map(id => api.delete(`/api/entrepots/${id}`)));
            flash('warning', `${selected.size} entrepôt(s) supprimé(s).`);
            setSelected(new Set());
            refresh();
        } catch {
            flash('danger', t('common.deleteError'));
        }
    };

    if (loading) return <Spinner />;

    return (
        <>
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div className="card px-4 py-2" style={{ borderRadius: 10, minWidth: 120 }}>
                    <div className="text-muted" style={{ fontSize: 12 }}>{t('dashboard.totalWarehouses')}</div>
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
                    <Link to="/entrepots/ajouter" className="btn btn-primary">
                        <i className="bi bi-plus-circle"></i> {t('entrepots.new')}
                    </Link>
                </div>
            </div>

            <div className="mb-4 d-flex gap-3 align-items-center flex-wrap">
                <div className="input-group" style={{ maxWidth: 400 }}>
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={(ev) => setSearch(ev.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('entrepots.searchPlaceholder')} />
                </div>

                <div className="d-flex align-items-center gap-2">
                    <span className="text-muted" style={{ fontSize: 13 }}><i className="bi bi-funnel"></i> {t('common.search')} :</span>
                    <input type="text"
                           value={filters.ville || ''}
                           onChange={(e) => updateFilters({ ville: e.target.value })}
                           className="form-control form-control-sm"
                           style={{ maxWidth: 150 }}
                           placeholder={t('clientForm.country')} />
                    {(search || Object.keys(filters).length > 0) && (
                        <button className="btn btn-sm btn-link text-danger p-0 ms-2" onClick={() => { setSearch(''); clearFilters(); }}>
                            <i className="bi bi-x-circle"></i> Effacer
                        </button>
                    )}
                </div>
            </div>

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
                                <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_entrepot')}>
                                    # <SortIcon column="id_entrepot" />
                                </th>
                                <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('nom')}>
                                    {t('entrepots.name')} <SortIcon column="nom" />
                                </th>
                                <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('ville')}>
                                    {t('clientForm.country')} <SortIcon column="ville" />
                                </th>
                                <th className="py-3 text-muted fw-semibold">
                                    {t('clientForm.address')}
                                </th>
                                <th className="py-3 text-muted fw-semibold text-center">
                                    {t('sidebar.warehouses')}
                                </th>
                                <th className="py-3 text-muted fw-semibold text-center">
                                    Statut
                                </th>
                                <th className="pe-4 py-3 text-end">{t('common.actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entrepots.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="text-center py-5 text-muted">
                                        <i className="bi bi-building" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                        <p className="mt-3">
                                            {search ? t('common.noResults') : t('entrepots.noWarehouse')}
                                        </p>
                                    </td>
                                </tr>
                            ) : entrepots.map((e) => (
                                <tr key={e.id_entrepot} style={{ background: selected.has(e.id_entrepot) ? '#fef2f2' : undefined }}>
                                    <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                        <input type="checkbox"
                                               checked={selected.has(e.id_entrepot)}
                                               onChange={() => toggleRow(e.id_entrepot)}
                                               style={{ cursor: 'pointer' }} />
                                    </td>
                                    <td className="ps-4 fw-bold" style={{ color: '#003087' }}>#{e.id_entrepot}</td>
                                    <td>
                                        <div className="d-flex align-items-center gap-2">
                                            <div style={{
                                                width: 32, height: 32, borderRadius: 8,
                                                background: '#e8f0fe', color: '#003087',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontWeight: 700, fontSize: 13
                                            }}>
                                                <i className="bi bi-building"></i>
                                            </div>
                                            <span className="fw-semibold">{e.nom}</span>
                                        </div>
                                    </td>
                                    <td className="text-muted">{e.ville || '—'}</td>
                                    <td className="text-muted" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {e.adresse || '—'}
                                    </td>
                                    <td className="text-center">
                                        <span className="badge" style={{ background: '#fdf4ff', color: '#7c3aed' }}>
                                            {e.nb_magasins}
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
                                            <Link to={`/entrepots/${e.id_entrepot}`}
                                                  className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}>
                                                <i className="bi bi-eye"></i>
                                            </Link>
                                            <button onClick={() => supprimer(e)}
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
                pages={pages}
                perPage={perPage}
                total={total}
                onPageChange={setPage}
                onPerPageChange={setPerPage}
            />
        </>
    );
}
