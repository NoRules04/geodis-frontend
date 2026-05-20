import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';

const STATUT_CFG = (t) => ({
    en_attente: { bg: '#fff8e1', color: '#b45309', label: t('reception.statusPending'),   icon: 'bi-clock-history' },
    partiel:    { bg: '#eff6ff', color: '#1d4ed8', label: t('reception.statusPartial'),   icon: 'bi-arrow-repeat'  },
    recu:       { bg: '#f0fdf4', color: '#15803d', label: t('reception.statusReceived'),  icon: 'bi-check2-circle' },
    annule:     { bg: '#fef2f2', color: '#b91c1c', label: t('reception.statusCancelled'), icon: 'bi-x-circle'      },
});

const getRecPrefix = (clientNom) => {
    const alpha = (clientNom || 'XXX').replace(/[^A-Za-z]/g, '').toUpperCase();
    return (alpha.slice(0, 3) || 'XXX').padEnd(3, 'X');
};

const todayISO = () => new Date().toISOString().split('T')[0];

export default function ReceptionListe() {
    const { t }     = useTranslation();
    const { flash } = useFlash();
    const navigate  = useNavigate();
    const statutCfg = STATUT_CFG(t);

    const [clients,       setClients]       = useState([]);
    const [entrepots,     setEntrepots]     = useState([]);
    const [selected,      setSelected]      = useState(new Set());
    const [panel,         setPanel]         = useState(null);
    const [panelLoading,  setPanelLoading]  = useState(false);
    const [panelDate,     setPanelDate]     = useState(todayISO());

    const {
        items: attendus, total, page, pages, perPage,
        search, loading, error, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/attendus_paginated');

    useEffect(() => {
        api.get('/api/clients').then(r => setClients(r.data));
        api.get('/api/entrepots').then(r => setEntrepots(r.data));
    }, []);

    useEffect(() => { setPanel(null); }, [page, search, JSON.stringify(filters)]);

    const allChecked  = attendus.length > 0 && selected.size === attendus.length;
    const someChecked = selected.size > 0 && !allChecked;
    const toggleAll   = () => setSelected(allChecked ? new Set() : new Set(attendus.map(a => a.id_attendu)));
    const toggleRow   = id => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

    const SortIcon = ({ column }) => {
        if (sortBy !== column) return <i className="bi bi-arrow-down-up text-muted ms-1" style={{ fontSize: 10 }}></i>;
        return order === 'asc'
            ? <i className="bi bi-sort-alpha-down ms-1" style={{ color: '#003087' }}></i>
            : <i className="bi bi-sort-alpha-up-alt ms-1" style={{ color: '#003087' }}></i>;
    };

    const handleSelect = async (a) => {
        if (panel?.attendu_id === a.id_attendu) { setPanel(null); return; }

        const prefix     = getRecPrefix(a.client_nom);
        const receptions = a.receptions || [];

        if (a.statut === 'en_attente') {
            setPanelLoading(a.id_attendu);
            try {
                const resp  = await api.post(`/api/attendus/${a.id_attendu}/demarrer`);
                const recId = resp.data.id_reception;
                setPanel({ attendu_id: a.id_attendu, client_nom: a.client_nom, rec_num: `REC${prefix}${recId}`, rec_id: recId, action: 'continuer' });
                setPanelDate(todayISO());
                refresh();
            } catch (err) {
                flash('danger', err.response?.data?.error || t('common.errorLoading'));
            } finally {
                setPanelLoading(false);
            }
        } else if (a.statut === 'partiel' && receptions.length > 0) {
            const enCours = receptions.find(r => r.statut === 'en_cours');
            const recRef  = enCours || receptions[0];
            setPanel({ attendu_id: a.id_attendu, client_nom: a.client_nom, rec_num: `REC${prefix}${recRef.id_reception}`, rec_id: recRef.id_reception, action: enCours ? 'continuer' : 'consulter' });
            setPanelDate(todayISO());
        } else if (a.statut === 'recu' && receptions.length > 0) {
            setPanel({ attendu_id: a.id_attendu, client_nom: a.client_nom, rec_num: `REC${prefix}${receptions[0].id_reception}`, rec_id: receptions[0].id_reception, action: 'consulter' });
        }
    };

    const deleteSelected = async () => {
        if (!window.confirm(t('reception.deleteConfirmMany', { count: selected.size }))) return;
        try {
            await Promise.all([...selected].map(id => api.delete(`/api/attendus/${id}`)));
            flash('warning', t('reception.deletedMany', { count: selected.size }));
            setSelected(new Set());
            setPanel(null);
            refresh();
        } catch {
            flash('danger', t('common.errorLoading'));
        }
    };

    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 12 }}>
                    <div className="text-muted" style={{ fontSize: 11, letterSpacing: 1 }}>{t('reception.totalToProcess')}</div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: '#003087', lineHeight: 1.2 }}>{total}</div>
                </div>
                {selected.size > 0 && (
                    <button className="btn btn-danger" onClick={deleteSelected}>
                        <i className="bi bi-trash me-1"></i>{t('reception.deleteSelected', { count: selected.size })}
                    </button>
                )}
            </div>

            {/* ── Recherche + filtres ── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group mb-2">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted" />
                    </span>
                    <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('reception.searchPlaceholder')} />
                    {search && (
                        <button className="btn btn-outline-secondary border-start-0" onClick={() => setSearch('')}>
                            <i className="bi bi-x" />
                        </button>
                    )}
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="text-muted fw-semibold" style={{ fontSize: 12 }}>
                        <i className="bi bi-funnel me-1"></i>{t('common.filterBy')} :
                    </span>
                    {['en_attente', 'partiel', 'recu'].map(s => {
                        const cfg    = statutCfg[s];
                        const active = filters.statut === s;
                        return (
                            <button key={s} onClick={() => updateFilters({ statut: active ? undefined : s })}
                                    className="btn btn-sm"
                                    style={{
                                        background: active ? cfg.color : cfg.bg,
                                        color: active ? '#fff' : cfg.color,
                                        border: `1px solid ${cfg.color}`,
                                        borderRadius: 20, fontSize: 11,
                                        padding: '3px 10px', fontWeight: active ? 600 : 400
                                    }}>
                                <i className={`bi ${cfg.icon} me-1`}></i>{cfg.label}
                            </button>
                        );
                    })}
                    <select value={filters.id_client || ''} onChange={e => updateFilters({ id_client: e.target.value || undefined })}
                            className="form-select form-select-sm" style={{ minWidth: 140, maxWidth: 200 }}>
                        <option value="">— {t('reception.client')} —</option>
                        {clients.map(c => <option key={c.id_client} value={c.id_client}>{c.nom}</option>)}
                    </select>
                    <select value={filters.id_entrepot || ''} onChange={e => updateFilters({ id_entrepot: e.target.value || undefined })}
                            className="form-select form-select-sm" style={{ minWidth: 130, maxWidth: 180 }}>
                        <option value="">— {t('reception.warehouse')} —</option>
                        {entrepots.map(e => <option key={e.id_entrepot} value={e.id_entrepot}>{e.nom}</option>)}
                    </select>
                    {(search || Object.values(filters).some(Boolean)) && (
                        <button className="btn btn-sm btn-outline-danger ms-auto"
                                onClick={() => { setSearch(''); clearFilters(); }}>
                            <i className="bi bi-x-circle me-1"></i>{t('reception.clearFilters')}
                        </button>
                    )}
                </div>
            </div>

            {/* ── États ── */}
            {loading && (
                <div className="text-center py-5 text-muted">
                    <div className="spinner-border" role="status" />
                    <p className="mt-2">{t('common.loading')}</p>
                </div>
            )}
            {!loading && error && (
                <div className="alert alert-danger" style={{ borderRadius: 12 }}>
                    <i className="bi bi-exclamation-triangle-fill me-2" />
                    {t('common.errorLoading')}
                    <button className="btn btn-sm btn-outline-danger ms-3" onClick={refresh}>
                        <i className="bi bi-arrow-clockwise me-1" />{t('common.retry')}
                    </button>
                </div>
            )}
            {!loading && !error && attendus.length === 0 && (
                <div className="text-center py-5 text-muted">
                    <i className="bi bi-inbox" style={{ fontSize: '3.5rem', opacity: 0.25 }} />
                    <p className="mt-3">{t('reception.noReception')}</p>
                </div>
            )}

            {/* ── Tableau ── */}
            {!loading && !error && attendus.length > 0 && (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                        <div style={{ overflowX: 'auto' }}>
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
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }}
                                            onClick={() => handleSort('id_attendu')}>
                                            # <SortIcon column="id_attendu" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">{t('reception.client')}</th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }}
                                            onClick={() => handleSort('num_dossier')}>
                                            {t('reception.file')} <SortIcon column="num_dossier" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">{t('reception.warehouse')}</th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }}
                                            onClick={() => handleSort('date_attendue')}>
                                            {t('reception.expectedDate')} <SortIcon column="date_attendue" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center">{t('sidebar.articles')}</th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }}
                                            onClick={() => handleSort('statut')}>
                                            {t('reception.status')} <SortIcon column="statut" />
                                        </th>
                                        <th className="pe-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {attendus.map(a => {
                                        const cfg       = statutCfg[a.statut] || statutCfg.en_attente;
                                        const isActive  = panel?.attendu_id === a.id_attendu;
                                        const isLoading = panelLoading === a.id_attendu;

                                        return (
                                            <tr key={a.id_attendu} style={{
                                                background: isActive ? '#f0fdf4' : selected.has(a.id_attendu) ? '#fef2f2' : undefined,
                                                borderLeft: isActive ? '3px solid #16a34a' : '3px solid transparent',
                                                transition: 'background 0.2s'
                                            }}>
                                                <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                                    <input type="checkbox"
                                                           checked={selected.has(a.id_attendu)}
                                                           onChange={() => toggleRow(a.id_attendu)}
                                                           style={{ cursor: 'pointer' }} />
                                                </td>
                                                <td className="ps-4">
                                                    <span style={{ fontWeight: 700, color: '#003087' }}>#{a.id_attendu}</span>
                                                </td>
                                                <td>
                                                    <div className="d-flex align-items-center gap-2">
                                                        <div style={{
                                                            width: 32, height: 32, borderRadius: 8,
                                                            background: '#e8f0fe', color: '#1d4ed8',
                                                            display: 'flex', alignItems: 'center',
                                                            justifyContent: 'center', fontWeight: 700,
                                                            fontSize: 13, flexShrink: 0,
                                                        }}>
                                                            {(a.client_nom || '?')[0].toUpperCase()}
                                                        </div>
                                                        <span className="fw-semibold">{a.client_nom || '—'}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    {a.num_dossier && <div className="fw-semibold">{a.num_dossier}</div>}
                                                    {a.titre && <div className="text-muted" style={{ fontSize: 11 }}>{a.titre}</div>}
                                                    {!a.num_dossier && !a.titre && <span className="text-muted">—</span>}
                                                </td>
                                                <td className="text-muted">{a.entrepot_nom || '—'}</td>
                                                <td>
                                                    <span style={{ background: '#f1f5f9', padding: '3px 8px', borderRadius: 6, fontSize: 12, color: '#475569' }}>
                                                        <i className="bi bi-calendar2 me-1" />{a.date_attendue || '—'}
                                                    </span>
                                                </td>
                                                <td className="text-center">
                                                    {(a.details || []).length > 0
                                                        ? <span className="badge" style={{ background: '#fdf4ff', color: '#7c3aed' }}>{a.details.length} art.</span>
                                                        : <span className="text-muted">—</span>
                                                    }
                                                </td>
                                                <td>
                                                    <span className="badge px-3 py-2" style={{ background: cfg.bg, color: cfg.color, borderRadius: 8, fontSize: 12 }}>
                                                        <i className={`bi ${cfg.icon} me-1`} />{cfg.label}
                                                    </span>
                                                </td>
                                                <td className="pe-3 text-end">
                                                    <button
                                                        className={`btn btn-sm ${isActive ? 'btn-success' : 'btn-outline-primary'}`}
                                                        style={{ borderRadius: 8, minWidth: 120 }}
                                                        disabled={isLoading}
                                                        onClick={() => handleSelect(a)}>
                                                        {isLoading
                                                            ? <><span className="spinner-border spinner-border-sm me-1" />{t('reception.starting')}</>
                                                            : isActive
                                                                ? <><i className="bi bi-check-circle-fill me-1" />{t('reception.selected')}</>
                                                                : <><i className="bi bi-hand-index-thumb me-1" />{t('reception.select')}</>
                                                        }
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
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

            {/* ── Panneau réception ── */}
            {panel && (
                <div className="mt-4" style={{
                    borderRadius: 16,
                    border: '2px solid #16a34a',
                    background: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 60%)',
                    boxShadow: '0 8px 32px rgba(22,163,74,0.15)',
                    overflow: 'hidden'
                }}>
                    <div style={{ background: '#16a34a', padding: '10px 24px' }}
                         className="d-flex align-items-center justify-content-between">
                        <span style={{ color: '#fff', fontWeight: 600, fontSize: 13, letterSpacing: 0.5 }}>
                            <i className="bi bi-box-seam me-2"></i>{t('reception.inProgress')}
                        </span>
                        <button className="btn btn-sm" style={{ color: '#fff', padding: '2px 8px' }} onClick={() => setPanel(null)}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>

                    <div className="p-4">
                        <div className="d-flex align-items-center gap-4 flex-wrap">

                            <div className="card border-0 shadow-sm px-4 py-3" style={{ borderRadius: 12, minWidth: 180 }}>
                                <div className="text-muted" style={{ fontSize: 10, letterSpacing: 1 }}>{t('reception.receptionNum')}</div>
                                <div style={{ fontSize: 26, fontWeight: 800, color: '#003087', letterSpacing: 2, lineHeight: 1.2 }}>
                                    {panel.rec_num}
                                </div>
                            </div>

                            <div style={{ width: 1, height: 56, background: '#d1fae5', flexShrink: 0 }} />

                            <div>
                                <div className="text-muted mb-1" style={{ fontSize: 11, letterSpacing: 0.5 }}>{t('reception.client').toUpperCase()}</div>
                                <div className="d-flex align-items-center gap-2">
                                    <div style={{
                                        width: 40, height: 40, borderRadius: 10,
                                        background: '#003087', color: '#fff',
                                        display: 'flex', alignItems: 'center',
                                        justifyContent: 'center', fontWeight: 700, fontSize: 16
                                    }}>
                                        {(panel.client_nom || '?')[0].toUpperCase()}
                                    </div>
                                    <span style={{ fontWeight: 700, fontSize: 16 }}>{panel.client_nom}</span>
                                </div>
                            </div>

                            <div style={{ width: 1, height: 56, background: '#d1fae5', flexShrink: 0 }} />

                            <div>
                                <div className="text-muted mb-1" style={{ fontSize: 11, letterSpacing: 0.5 }}>
                                    <i className="bi bi-calendar-event me-1"></i>{t('reception.entryDate')}
                                </div>
                                <input
                                    type="date"
                                    value={panelDate}
                                    onChange={e => setPanelDate(e.target.value)}
                                    style={{
                                        border: '2px solid #16a34a', borderRadius: 10,
                                        padding: '6px 12px', fontSize: 15, fontWeight: 700,
                                        color: '#15803d', background: '#f0fdf4',
                                        cursor: 'pointer', outline: 'none',
                                    }}
                                />
                            </div>

                            <div className="ms-auto">
                                {panel.action === 'continuer' && (
                                    <button
                                        className="btn btn-primary px-5 py-2"
                                        style={{ borderRadius: 12, fontSize: 15, fontWeight: 600, boxShadow: '0 4px 12px rgba(29,78,216,0.3)' }}
                                        onClick={() => navigate(`/receptions/scan/${panel.rec_id}`, { state: { returnTo: '/receptions', dateEntree: panelDate } })}>
                                        <i className="bi bi-arrow-right-circle me-2" />{t('reception.continueReception')}
                                    </button>
                                )}
                                {panel.action === 'consulter' && (
                                    <button
                                        className="btn btn-outline-success px-5 py-2"
                                        style={{ borderRadius: 12, fontSize: 15, fontWeight: 600 }}
                                        onClick={() => navigate(`/receptions/scan/${panel.rec_id}`, { state: { returnTo: '/receptions', dateEntree: panelDate } })}>
                                        <i className="bi bi-check2-circle me-2" />{t('reception.viewReception')}
                                    </button>
                                )}
                            </div>

                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
