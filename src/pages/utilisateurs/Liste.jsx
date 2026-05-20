import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function UtilisateursListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: users, total, page, pages, perPage,
        search, loading, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/utilisateurs_paginated');

    const toggleActif = async (u) => {
        try {
            await api.post(`/api/utilisateurs/${u.id_utilisateur}/toggle`);
            flash('success', t('common.active'));
            refresh();
        } catch {
            flash('danger', t('common.errorLoading'));
        }
    };

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc' 
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    return (
        <>
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div className="card px-4 py-2" style={{ borderRadius: 10, minWidth: 120 }}>
                    <div className="text-muted" style={{ fontSize: 12 }}>{t('dashboard.totalUsers')}</div>
                    <div style={{ fontSize: 22, fontWeight: 600, color: '#003087' }}>
                        {total}
                    </div>
                </div>
                <Link to="/utilisateurs/ajouter" className="btn btn-primary">
                    <i className="bi bi-plus-circle"></i> {t('utilisateurs.new')}
                </Link>
            </div>

            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group mb-2">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={(e) => setSearch(e.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('utilisateurs.searchPlaceholder')} />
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
                    {/* Rôle en badges cliquables */}
                    {[
                        { val: 'responsable', label: t('utilisateurs.manager'), color: '#003087', bg: '#e8f0fe' },
                        { val: 'operateur',   label: t('utilisateurs.operator'), color: '#16a34a', bg: '#f0fdf4' }
                    ].map(r => {
                        const active = filters.role === r.val;
                        return (
                            <button key={r.val}
                                onClick={() => updateFilters({ role: active ? undefined : r.val })}
                                className="btn btn-sm"
                                style={{
                                    background: active ? r.color : r.bg,
                                    color: active ? '#fff' : r.color,
                                    border: `1px solid ${r.color}`,
                                    borderRadius: 20, fontSize: 11, padding: '3px 10px',
                                    fontWeight: active ? 600 : 400
                                }}>
                                {r.label}
                            </button>
                        );
                    })}
                    {/* Statut */}
                    {[
                        { val: 'true',  label: t('common.active'),   color: '#16a34a', bg: '#f0fdf4' },
                        { val: 'false', label: t('common.inactive'),  color: '#dc2626', bg: '#fef2f2' }
                    ].map(s => {
                        const active = filters.actif === s.val;
                        return (
                            <button key={s.val}
                                onClick={() => updateFilters({ actif: active ? undefined : s.val })}
                                className="btn btn-sm"
                                style={{
                                    background: active ? s.color : s.bg,
                                    color: active ? '#fff' : s.color,
                                    border: `1px solid ${s.color}`,
                                    borderRadius: 20, fontSize: 11, padding: '3px 10px',
                                    fontWeight: active ? 600 : 400
                                }}>
                                {s.label}
                            </button>
                        );
                    })}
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
                        <div className="card-body p-0" style={{overflowX:'auto'}}>
                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                    <tr>
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_utilisateur')}>
                                            # <SortIcon column="id_utilisateur" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('nom')}>
                                            {t('clientForm.name')} <SortIcon column="nom" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('email')}>
                                            {t('login.email')} <SortIcon column="email" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">{t('contacts.position')}</th>
                                        <th className="py-3 text-muted fw-semibold">Service</th>
                                        <th className="py-3 text-muted fw-semibold">Tâche</th>
                                        <th className="py-3 text-muted fw-semibold">Statut</th>
                                        <th className="pe-4 py-3 text-end">{t('common.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.length === 0 ? (
                                        <tr>
                                            <td colSpan="8" className="text-center py-5 text-muted">
                                                <i className="bi bi-people" style={{ fontSize: '3rem', opacity: 0.2 }}></i>
                                                <p className="mt-3">{t('utilisateurs.noUser')}</p>
                                            </td>
                                        </tr>
                                    ) : users.map((u) => (
                                        <tr key={u.id_utilisateur}>
                                            <td className="ps-4 fw-bold" style={{ color: '#003087' }}>#{u.id_utilisateur}</td>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <div style={{
                                                        width: 32, height: 32, borderRadius: 8,
                                                        background: '#003087', color: 'white',
                                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                        fontWeight: 700, fontSize: 13
                                                    }}>
                                                        {(u.nom || '').substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <span className="fw-semibold">{u.nom}</span>
                                                </div>
                                            </td>
                                            <td className="text-muted">{u.email}</td>
                                            <td>
                                                <span className="badge" style={{ background: '#e8f0fe', color: '#003087' }}>
                                                    {u.role === 'responsable' ? t('utilisateurs.manager') : t('utilisateurs.operator')}
                                                </span>
                                            </td>
                                            <td className="text-muted">{u.service || '—'}</td>
                                            <td className="text-muted">{u.tache || '—'}</td>
                                            <td>
                                                <span className={`badge px-3 py-2 ${u.actif ? 'bg-success' : 'bg-danger'}`} style={{ borderRadius: 8 }}>
                                                    {u.actif ? t('common.active') : t('common.inactive')}
                                                </span>
                                            </td>
                                            <td className="pe-4 text-end">
                                                <div className="d-flex gap-2 justify-content-end">
                                                    <Link to={`/utilisateurs/modifier/${u.id_utilisateur}`}
                                                          className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}>
                                                        <i className="bi bi-pencil"></i>
                                                    </Link>
                                                    <button onClick={() => toggleActif(u)}
                                                            className={`btn btn-sm ${u.actif ? 'btn-outline-danger' : 'btn-outline-success'}`} style={{ borderRadius: 8 }}>
                                                        <i className={`bi ${u.actif ? 'bi-toggle-on' : 'bi-toggle-off'}`}></i>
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
            )}
        </>
    );
}
