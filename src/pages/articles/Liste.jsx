import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function ArticlesListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: articles, total, page, pages, perPage,
        search, loading, error, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/articles_paginated');

    const [clients,       setClients]       = useState([]);
    const [categorieInput,setCategorieInput] = useState('');
    const [selected,      setSelected]       = useState(new Set());
    const [forceModal,    setForceModal]     = useState(null); // { article, nb_stock, nb_recep, nb_attendus }

    useEffect(() => {
        api.get('/api/clients').then(r => setClients(r.data));
    }, []);

    const allChecked  = articles.length > 0 && selected.size === articles.length;
    const someChecked = selected.size > 0 && !allChecked;
    const toggleAll   = () => setSelected(allChecked ? new Set() : new Set(articles.map(a => a.id_article)));
    const toggleRow   = id => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

    const handleCategorieChange = (val) => {
        setCategorieInput(val);
        updateFilters({ categorie: val || undefined });
    };

    const activeFilterCount = [filters.id_client, filters.categorie].filter(Boolean).length;
    const hasFilters = search || activeFilterCount > 0;

    const handleClear = () => {
        setSearch('');
        clearFilters();
        setCategorieInput('');
    };

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc'
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    const supprimer = async (a) => {
        if (!window.confirm(t('articles.deleteQuestion', { name: a.designation }))) return;
        try {
            await api.delete(`/api/articles/${a.id_article}`);
            flash('warning', t('articles.deleted'));
            refresh();
        } catch (err) {
            const data = err.response?.data;
            if (err.response?.status === 409 && data?.can_force) {
                setForceModal({ article: a, nb_stock: data.nb_stock, nb_recep: data.nb_recep, nb_attendus: data.nb_attendus });
            } else {
                flash('danger', data?.error || t('articles.deleteError'));
            }
        }
    };

    const forceSupprimer = async () => {
        if (!forceModal) return;
        try {
            await api.delete(`/api/articles/${forceModal.article.id_article}?force=true`);
            flash('warning', t('articles.deleted'));
            setForceModal(null);
            refresh();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('articles.deleteError'));
        }
    };

    const deleteSelected = async () => {
        if (!window.confirm(`Supprimer ${selected.size} article(s) sélectionné(s) ?`)) return;
        const ids = [...selected];
        let deleted = 0;
        const errors = [];
        for (const id of ids) {
            try {
                await api.delete(`/api/articles/${id}`);
                deleted++;
            } catch (err) {
                errors.push(err.response?.data?.error || `Erreur sur l'article #${id}`);
            }
        }
        if (deleted > 0) {
            flash('warning', `${deleted} article(s) supprimé(s).`);
            refresh();
        }
        if (errors.length > 0) {
            flash('danger', errors[0]);
        }
        setSelected(new Set());
    };

    return (
        <>
            {/* ── En-tête ─────────────────────────────────────── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div className="card px-4 py-2 border-0 shadow-sm" style={{ borderRadius: 10 }}>
                    <div className="text-muted" style={{ fontSize: 12 }}>{t('dashboard.totalArticles')}</div>
                    <div style={{ fontSize: 22, fontWeight: 600, color: '#003087' }}>{total}</div>
                </div>
                <div className="d-flex gap-2 align-items-center">
                    {selected.size > 0 && (
                        <button className="btn btn-danger" onClick={deleteSelected}>
                            <i className="bi bi-trash me-1"></i>
                            Supprimer ({selected.size})
                        </button>
                    )}
                    <Link to="/articles/ajouter" className="btn btn-primary">
                        <i className="bi bi-plus-circle me-1"></i>{t('articles.newArticle')}
                    </Link>
                </div>
            </div>

            {/* ── Barre de recherche + filtres ─────────────────── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group mb-2">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="form-control border-start-0"
                        placeholder={t('articles.searchPlaceholder')}
                    />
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

                    <select
                        value={filters.id_client || ''}
                        onChange={(e) => updateFilters({ id_client: e.target.value || undefined })}
                        className="form-select form-select-sm"
                        style={{ minWidth: 160, maxWidth: 220 }}
                    >
                        <option value="">{t('articles.allClients')}</option>
                        {clients.map(c => (
                            <option key={c.id_client} value={c.id_client}>{c.nom}</option>
                        ))}
                    </select>

                    <input
                        type="text"
                        value={categorieInput}
                        onChange={(e) => handleCategorieChange(e.target.value)}
                        className="form-control form-control-sm"
                        style={{ minWidth: 130, maxWidth: 180 }}
                        placeholder={t('reception.category')}
                    />

                    {activeFilterCount > 0 && (
                        <span className="badge" style={{ background: '#003087', fontSize: 11 }}>
                            {activeFilterCount} filtre{activeFilterCount > 1 ? 's' : ''}
                        </span>
                    )}

                    {hasFilters && (
                        <button
                            className="btn btn-sm btn-outline-danger ms-auto"
                            onClick={handleClear}
                        >
                            <i className="bi bi-x-circle me-1"></i>{t('common.clearFilters')}
                        </button>
                    )}
                </div>
            </div>

            {loading && <Spinner />}

            {!loading && error && (
                <div className="alert alert-danger d-flex align-items-center gap-2" style={{ borderRadius: 12 }}>
                    <i className="bi bi-exclamation-triangle-fill fs-5" />
                    <div>
                        <strong>{t('common.errorLoading')} :</strong> {error}
                        <button className="btn btn-sm btn-outline-danger ms-3" onClick={refresh}>
                            <i className="bi bi-arrow-clockwise me-1" />{t('common.loading')}
                        </button>
                    </div>
                </div>
            )}

            {!loading && !error && (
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
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_article')}>
                                            # <SortIcon column="id_article" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('designation')}>
                                            {t('reception.article')} <SortIcon column="designation" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('reception.client')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('categorie')}>
                                            {t('reception.category')} <SortIcon column="categorie" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('reception.unitPrice')} (A/V)
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ cursor: 'pointer' }} onClick={() => handleSort('stock_min')}>
                                            {t('regulation.currentStock')} <SortIcon column="stock_min" />
                                        </th>
                                        <th className="pe-4 py-3 text-end">{t('common.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {articles.length === 0 ? (
                                        <tr>
                                            <td colSpan="8" className="text-center py-5 text-muted">
                                                <i className="bi bi-box" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">
                                                    {hasFilters ? t('articles.noResult') : t('articles.noArticle')}
                                                </p>
                                                {hasFilters && (
                                                    <button className="btn btn-sm btn-outline-secondary" onClick={handleClear}>
                                                        <i className="bi bi-x-circle me-1"></i>{t('common.clearFilters')}
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ) : articles.map((a) => (
                                        <tr key={a.id_article} style={{ background: selected.has(a.id_article) ? '#fef2f2' : undefined }}>
                                            <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                                <input type="checkbox"
                                                       checked={selected.has(a.id_article)}
                                                       onChange={() => toggleRow(a.id_article)}
                                                       style={{ cursor: 'pointer' }} />
                                            </td>
                                            <td className="ps-4 fw-bold" style={{ color: '#003087' }}>#{a.id_article}</td>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <div style={{
                                                        width: 32, height: 32, borderRadius: 8,
                                                        background: '#e8f0fe', color: '#003087',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        fontSize: 14
                                                    }}>
                                                        <i className="bi bi-box"></i>
                                                    </div>
                                                    <div>
                                                        <div className="fw-semibold">{a.designation}</div>
                                                        <div className="text-muted" style={{ fontSize: 11 }}>{a.code_barre || '—'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="text-muted">{a.client_nom}</td>
                                            <td>
                                                {a.categorie
                                                    ? <span className="badge" style={{ background: '#e8f0fe', color: '#003087' }}>{a.categorie}</span>
                                                    : <span className="text-muted">—</span>
                                                }
                                            </td>
                                            <td>
                                                <div className="fw-semibold" style={{ color: '#003087' }}>{a.prix_achat} TND</div>
                                                <div className="text-muted" style={{ fontSize: 11 }}>{a.prix_vente} TND</div>
                                            </td>
                                            <td className="text-center">
                                                <span className={`badge px-3 py-2`} style={{
                                                    borderRadius: 8,
                                                    background: a.stock_actuel > 0
                                                        ? (a.stock_min && a.stock_actuel <= a.stock_min ? '#dc2626' : '#16a34a')
                                                        : '#6b7280'
                                                }}>
                                                    {a.stock_actuel ?? 0} {a.unite}
                                                </span>
                                            </td>
                                            <td className="pe-4 text-end">
                                                <div className="d-flex gap-2 justify-content-end">
                                                    <Link to={`/articles/modifier/${a.id_article}`}
                                                          className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}>
                                                        <i className="bi bi-pencil"></i>
                                                    </Link>
                                                    <button onClick={() => supprimer(a)}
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
                        page={page} perPage={perPage} total={total} pages={pages}
                        onPageChange={setPage} onPerPageChange={setPerPage}
                    />
                </>
            )}

            {/* ── Modal suppression forcée ─────────────────────────── */}
            {forceModal && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 2000 }}
                     onClick={() => setForceModal(null)}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 460 }}
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#dc2626' }}>
                                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                                    Suppression avec données liées
                                </h6>
                                <button className="btn-close" onClick={() => setForceModal(null)}></button>
                            </div>
                            <div className="modal-body">
                                <div className="mb-3 p-3" style={{ background: '#fef2f2', borderRadius: 10, border: '1px solid #fecaca' }}>
                                    <div className="fw-semibold mb-1" style={{ color: '#1e293b' }}>
                                        {forceModal.article.designation}
                                    </div>
                                    <div className="text-muted" style={{ fontSize: 12 }}>
                                        Client : {forceModal.article.client_nom}
                                    </div>
                                </div>
                                <p style={{ fontSize: 13 }}>
                                    Cet article possède des données enregistrées qui seront <strong>définitivement supprimées</strong> :
                                </p>
                                <div className="d-flex flex-column gap-2">
                                    {forceModal.nb_stock > 0 && (
                                        <div className="d-flex align-items-center gap-2 p-2"
                                             style={{ background: '#fff7ed', borderRadius: 8, fontSize: 13 }}>
                                            <i className="bi bi-archive-fill text-warning"></i>
                                            <span><strong>{forceModal.nb_stock}</strong> ligne(s) de stock</span>
                                        </div>
                                    )}
                                    {forceModal.nb_recep > 0 && (
                                        <div className="d-flex align-items-center gap-2 p-2"
                                             style={{ background: '#fff7ed', borderRadius: 8, fontSize: 13 }}>
                                            <i className="bi bi-truck-flatbed text-warning"></i>
                                            <span><strong>{forceModal.nb_recep}</strong> détail(s) de réception</span>
                                        </div>
                                    )}
                                    {forceModal.nb_attendus > 0 && (
                                        <div className="d-flex align-items-center gap-2 p-2"
                                             style={{ background: '#fff7ed', borderRadius: 8, fontSize: 13 }}>
                                            <i className="bi bi-clipboard2-check text-warning"></i>
                                            <span><strong>{forceModal.nb_attendus}</strong> détail(s) d'attendu</span>
                                        </div>
                                    )}
                                </div>
                                <div className="mt-3 p-2" style={{ background: '#fef2f2', borderRadius: 8, fontSize: 12, color: '#dc2626' }}>
                                    <i className="bi bi-info-circle me-1"></i>
                                    Cette action est <strong>irréversible</strong>. Toutes les données liées seront supprimées.
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm" onClick={() => setForceModal(null)}>
                                    Annuler
                                </button>
                                <button className="btn btn-danger btn-sm fw-semibold" onClick={forceSupprimer}>
                                    <i className="bi bi-trash me-1"></i>
                                    Supprimer quand même
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
