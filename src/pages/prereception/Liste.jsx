import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import ImportExcelModal from '../../components/ImportExcelModal';
import EditExcelModal from '../../components/EditExcelModal';

const STATUT = (t) => ({
    en_attente: { bg: '#fff8e1', color: '#b45309', label: t('reception.statusPending'),   icon: 'bi-clock-history' },
    partiel:    { bg: '#eff6ff', color: '#1d4ed8', label: t('reception.statusPartial'),   icon: 'bi-arrow-repeat'  },
    recu:       { bg: '#f0fdf4', color: '#15803d', label: t('reception.statusReceived'),  icon: 'bi-check2-circle' },
    annule:     { bg: '#fef2f2', color: '#b91c1c', label: t('reception.statusCancelled'), icon: 'bi-x-circle'      },
});

export default function ReceptionListe() {
    const { t }           = useTranslation();
    const { flash }       = useFlash();
    const navigate        = useNavigate();
    const [exporting, setExporting] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [voirAttendu,      setVoirAttendu]      = useState(null);
    const [editExcelAttendu, setEditExcelAttendu] = useState(null);
    const [excelPanel,       setExcelPanel]       = useState(null); // attendu dont on affiche l'Excel en panneau
    const [selected,         setSelected]         = useState(new Set());

    const {
        items: attendus, total, page, pages, perPage,
        search, loading, error, sortBy, order, filters,
        setPage, setPerPage, setSearch, handleSort, updateFilters, clearFilters, refresh
    } = usePagination('/api/attendus_paginated');

    const [clients, setClients] = useState([]);
    const [entrepots, setEntrepots] = useState([]);
    useEffect(() => {
        api.get('/api/clients').then(r => setClients(r.data));
        api.get('/api/entrepots').then(r => setEntrepots(r.data));
    }, []);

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

    const statutCfg = STATUT(t);

    const handleImportSuccess = (result) => {
        const msg = t('reception.importSuccess', { created: result.created_attendus, lignes: result.lignes_importees })
            + (result.avertissements?.length > 0 ? ` ${t('reception.importWarnings', { count: result.avertissements.length })}` : '');
        flash('success', msg);
        refresh();
    };

    const exporterExcel = async () => {
        setExporting(true);
        try {
            const params = new URLSearchParams();
            if (search) params.set('search', search);
            const resp = await api.get(
                `/api/attendus/export-excel?${params}`,
                { responseType: 'blob' }
            );
            const cd       = resp.headers['content-disposition'] || '';
            const match    = cd.match(/filename="?([^";\n]+)"?/);
            const filename = match ? match[1] : `geodis_attendus_${Date.now()}.xlsx`;
            const url  = window.URL.createObjectURL(new Blob([resp.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            flash('success', t('reception.exportSuccess', { count: total }));
        } catch {
            flash('danger', t('common.errorLoading'));
        } finally {
            setExporting(false);
        }
    };

    const deleteSelected = async () => {
        if (!window.confirm(t('reception.deleteConfirmMany', { count: selected.size }))) return;
        try {
            await Promise.all([...selected].map(id => api.delete(`/api/attendus/${id}`)));
            flash('warning', t('reception.deletedMany', { count: selected.size }));
            setSelected(new Set());
            refresh();
        } catch {
            flash('danger', t('common.errorLoading'));
        }
    };

    /* ══════════════════════════════════════════════════════════ */
    return (
        <>
            {showImportModal && (
                <ImportExcelModal
                    onClose={() => setShowImportModal(false)}
                    onSuccess={handleImportSuccess}
                    flash={flash}
                />
            )}
            {editExcelAttendu && (
                <EditExcelModal
                    attendu={editExcelAttendu}
                    onClose={() => setEditExcelAttendu(null)}
                    onSaved={() => {
                        flash('success', t('reception.excelUpdated'));
                        setEditExcelAttendu(null);
                        refresh();
                    }}
                />
            )}

            {/* ─── En-tête ──────────────────────────────────── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 12 }}>
                    <div className="text-muted" style={{ fontSize: 11, letterSpacing: 1 }}>{t('reception.totalExpected').toUpperCase()}</div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: '#003087', lineHeight: 1.2 }}>
                        {total}
                    </div>
                </div>

                <div className="d-flex gap-2 flex-wrap align-items-center">
                    {selected.size > 0 && (
                        <button className="btn btn-danger" onClick={deleteSelected}>
                            <i className="bi bi-trash me-1"></i>
                            {t('reception.deleteSelected', { count: selected.size })}
                        </button>
                    )}
                    <button
                        className="btn d-flex align-items-center gap-2"
                        style={{
                            background: '#16a34a', color: '#fff', borderRadius: 10,
                            border: 'none', fontWeight: 500
                        }}
                        onClick={exporterExcel}
                        disabled={exporting || total === 0}
                        title="Télécharger en Excel"
                    >
                        {exporting
                            ? <span className="spinner-border spinner-border-sm" />
                            : <i className="bi bi-file-earmark-excel-fill" style={{ fontSize: 16 }} />
                        }
                        {exporting ? t('reception.exporting') : t('reception.exportExcel')}
                    </button>

                    <Link to="/reception/ajouter" className="btn btn-primary d-flex align-items-center gap-2"
                        style={{ borderRadius: 10 }}>
                        <i className="bi bi-plus-circle" />
                        {t('reception.newExpected')}
                    </Link>
                </div>
            </div>

            {/* ── Barre de recherche + filtres ─────────────────── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group mb-2">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted" />
                    </span>
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="form-control border-start-0"
                        placeholder={t('reception.searchPlaceholder')}
                    />
                    {search && (
                        <button className="btn btn-outline-secondary border-start-0" onClick={() => setSearch('')}>
                            <i className="bi bi-x" />
                        </button>
                    )}
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="text-muted fw-semibold" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                        <i className="bi bi-funnel me-1"></i>{t('common.filterBy')} :
                    </span>

                    {['en_attente', 'partiel', 'recu', 'annule'].map(s => {
                        const cfg = statutCfg[s] || {};
                        const active = filters.statut === s;
                        return (
                            <button
                                key={s}
                                onClick={() => updateFilters({ statut: active ? undefined : s })}
                                className="btn btn-sm"
                                style={{
                                    background: active ? cfg.color || '#003087' : cfg.bg || '#f0f0f0',
                                    color: active ? '#fff' : cfg.color || '#555',
                                    border: `1px solid ${cfg.color || '#ddd'}`,
                                    borderRadius: 20,
                                    fontSize: 11,
                                    padding: '3px 10px',
                                    fontWeight: active ? 600 : 400
                                }}
                            >
                                <i className={`bi ${cfg.icon || 'bi-circle'} me-1`}></i>
                                {cfg.label || s}
                            </button>
                        );
                    })}

                    <select value={filters.id_client || ''}
                            onChange={(e) => updateFilters({ id_client: e.target.value || undefined })}
                            className="form-select form-select-sm"
                            style={{ minWidth: 140, maxWidth: 200 }}>
                        <option value="">— {t('reception.client')} —</option>
                        {clients.map(c => <option key={c.id_client} value={c.id_client}>{c.nom}</option>)}
                    </select>

                    <select value={filters.id_entrepot || ''}
                            onChange={(e) => updateFilters({ id_entrepot: e.target.value || undefined })}
                            className="form-select form-select-sm"
                            style={{ minWidth: 130, maxWidth: 180 }}>
                        <option value="">— {t('reception.warehouse')} —</option>
                        {entrepots.map(e => <option key={e.id_entrepot} value={e.id_entrepot}>{e.nom}</option>)}
                    </select>

                    {(search || Object.values(filters).some(Boolean)) && (
                        <button className="btn btn-sm btn-outline-danger ms-auto"
                                onClick={() => { setSearch(''); clearFilters(); }}>
                            <i className="bi bi-x-circle me-1"></i>{t('common.clearFilters')}
                        </button>
                    )}
                </div>
            </div>

            {/* ─── États ──────────────────────────────────────── */}
            {loading && (
                <div className="text-center py-5 text-muted">
                    <div className="spinner-border" role="status" />
                    <p className="mt-2">{t('common.loading')}</p>
                </div>
            )}

            {!loading && error && (
                <div className="alert alert-danger d-flex align-items-center gap-2" style={{ borderRadius: 12 }}>
                    <i className="bi bi-exclamation-triangle-fill fs-5" />
                    <div>
                        <strong>{t('common.errorLoading')} :</strong> {error}
                        <button className="btn btn-sm btn-outline-danger ms-3" onClick={refresh}>
                            <i className="bi bi-arrow-clockwise me-1" /> {t('common.loading')}
                        </button>
                    </div>
                </div>
            )}

            {!loading && !error && attendus.length === 0 && (
                <div className="text-center py-5 text-muted">
                    <i className="bi bi-truck" style={{ fontSize: '3.5rem', opacity: 0.25 }} />
                    <p className="mt-3">
                        {search ? t('common.noResults') : t('reception.noExpected')}
                    </p>
                    {!search && (
                        <Link to="/reception/ajouter" className="btn btn-primary">
                            <i className="bi bi-plus-circle me-2" /> {t('reception.createFirstExpected')}
                        </Link>
                    )}
                </div>
            )}

            {/* ─── Tableau ─────────────────────────────────────── */}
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
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 60, cursor: 'pointer' }} onClick={() => handleSort('id_attendu')}>
                                            # <SortIcon column="id_attendu" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('reception.client')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('num_dossier')}>
                                            {t('reception.file')} / {t('reception.importTitle')} <SortIcon column="num_dossier" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold">
                                            {t('reception.warehouse')}
                                        </th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('date_attendue')}>
                                            {t('reception.expectedDate')} <SortIcon column="date_attendue" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ cursor: 'pointer' }} onClick={() => handleSort('total_colis')}>
                                            {t('reception.totalPackages')} <SortIcon column="total_colis" />
                                        </th>
                                        <th className="py-3 text-muted fw-semibold text-center">{t('sidebar.articles')}</th>
                                        <th className="py-3 text-muted fw-semibold" style={{ cursor: 'pointer' }} onClick={() => handleSort('statut')}>
                                            {t('reception.status')} <SortIcon column="statut" />
                                        </th>
                                        <th className="pe-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {attendus.map(a => {
                                        const cfg = statutCfg[a.statut] || statutCfg.en_attente;
                                        return (
                                            <tr key={a.id_attendu} style={{ background: selected.has(a.id_attendu) ? '#fef2f2' : undefined }}>
                                                <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                                    <input type="checkbox"
                                                           checked={selected.has(a.id_attendu)}
                                                           onChange={() => toggleRow(a.id_attendu)}
                                                           style={{ cursor: 'pointer' }} />
                                                </td>
                                                <td className="ps-4">
                                                    <span style={{ fontWeight: 700, color: '#003087' }}>
                                                        #{a.id_attendu}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="d-flex align-items-center gap-2">
                                                        <div style={{
                                                            width: 32, height: 32, borderRadius: 8,
                                                            background: '#e8f0fe', color: '#1d4ed8',
                                                            display: 'flex', alignItems: 'center',
                                                            justifyContent: 'center', fontWeight: 700, fontSize: 13,
                                                            flexShrink: 0,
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
                                                    <span style={{
                                                        background: '#f1f5f9', padding: '3px 8px',
                                                        borderRadius: 6, fontSize: 12, color: '#475569',
                                                    }}>
                                                        <i className="bi bi-calendar2 me-1" />
                                                        {a.date_attendue || '—'}
                                                    </span>
                                                </td>

                                                <td className="text-center">
                                                    {a.total_colis > 0
                                                        ? <span className="badge" style={{ background: '#e8f0fe', color: '#1d4ed8' }}>{a.total_colis}</span>
                                                        : <span className="text-muted">—</span>
                                                    }
                                                </td>

                                                <td className="text-center">
                                                    {(a.details || []).length > 0
                                                        ? <span className="badge" style={{ background: '#fdf4ff', color: '#7c3aed' }}>{a.details.length} art.</span>
                                                        : <span className="text-muted">—</span>
                                                    }
                                                </td>

                                                <td>
                                                    <span className="badge px-3 py-2" style={{
                                                        background: cfg.bg, color: cfg.color,
                                                        borderRadius: 8, fontSize: 12,
                                                    }}>
                                                        <i className={`bi ${cfg.icon} me-1`} />
                                                        {cfg.label}
                                                    </span>
                                                </td>

                                                <td className="pe-3 text-end">
                                                    <div className="d-flex gap-1 justify-content-end flex-wrap">
                                                        <button className="btn btn-sm btn-outline-primary" style={{ borderRadius: 8 }}
                                                            onClick={() => setVoirAttendu(a)}>
                                                            <i className="bi bi-eye me-1" />{t('reception.view')}
                                                        </button>
                                                        <Link
                                                            to={`/reception/modifier/${a.id_attendu}`}
                                                            state={{ attendu: a }}
                                                            className="btn btn-sm btn-outline-secondary"
                                                            style={{ borderRadius: 8 }}>
                                                            <i className="bi bi-pencil-square me-1" />{t('reception.edit')}
                                                        </Link>
                                                        {a.excel_data && (
                                                            <button className="btn btn-sm btn-outline-secondary" style={{ borderRadius: 8 }}
                                                                onClick={() => setExcelPanel(a)}>
                                                                <i className="bi bi-file-earmark-spreadsheet me-1" />{t('reception.excelTable')}
                                                            </button>
                                                        )}
                                                    </div>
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

            {/* ── Modal Voir détails attendu ── */}
            {voirAttendu && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }}
                     onClick={() => setVoirAttendu(null)}>
                    <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <div>
                                    <h6 className="modal-title fw-bold mb-0" style={{ color: '#003087' }}>
                                        <i className="bi bi-file-earmark-text me-2"></i>
                                        {t('reception.attenduTitle')} #{voirAttendu.id_attendu} — {voirAttendu.client_nom}
                                    </h6>
                                    <small className="text-muted">{voirAttendu.entrepot_nom} · {voirAttendu.date_attendue}</small>
                                </div>
                                <button className="btn-close" onClick={() => setVoirAttendu(null)}></button>
                            </div>
                            <div className="modal-body pt-3">

                                <h6 className="fw-semibold mb-2" style={{ color: '#003087', fontSize: 13 }}>
                                    <i className="bi bi-folder me-1"></i>{t('reception.fileInfo')}
                                </h6>
                                <div className="row g-2 mb-3">
                                    {[
                                        { label: t('reception.fileNumber'),        value: voirAttendu.num_dossier },
                                        { label: t('reception.file'),              value: voirAttendu.dossier },
                                        { label: t('reception.importTitle'),       value: voirAttendu.titre },
                                        { label: t('reception.category'),          value: voirAttendu.rubrique },
                                        { label: t('reception.port'),              value: voirAttendu.escale },
                                        { label: t('reception.supplierInvoice'),   value: voirAttendu.num_facture },
                                        { label: t('reception.warehouseExitDate'), value: voirAttendu.date_sortie_magasin },
                                        { label: t('reception.warehouseEntryDate'),value: voirAttendu.date_entree_entrepot },
                                    ].map(({ label, value }) => (
                                        <div className="col-md-3 col-6" key={label}>
                                            <div style={{ fontSize: 11, color: '#888' }}>{label}</div>
                                            <div style={{ fontSize: 13, fontWeight: 500 }}>{value || <span className="text-muted">—</span>}</div>
                                        </div>
                                    ))}
                                </div>

                                <h6 className="fw-semibold mb-2" style={{ color: '#003087', fontSize: 13 }}>
                                    <i className="bi bi-boxes me-1"></i>{t('reception.quantities')}
                                </h6>
                                <div className="row g-2 mb-3">
                                    <div className="col-md-3 col-6">
                                        <div style={{ fontSize: 11, color: '#888' }}>{t('reception.totalPackages')}</div>
                                        <div style={{ fontSize: 13, fontWeight: 500 }}>{voirAttendu.total_colis || '—'}</div>
                                    </div>
                                    <div className="col-md-3 col-6">
                                        <div style={{ fontSize: 11, color: '#888' }}>{t('reception.totalPieces')}</div>
                                        <div style={{ fontSize: 13, fontWeight: 500 }}>{voirAttendu.total_pieces || '—'}</div>
                                    </div>
                                </div>

                                {(voirAttendu.details || []).length > 0 && (
                                    <>
                                        <h6 className="fw-semibold mb-2" style={{ color: '#003087', fontSize: 13 }}>
                                            <i className="bi bi-list-check me-1"></i>{t('reception.expectedArticles')} ({voirAttendu.details.length})
                                        </h6>
                                        <div style={{ overflowX: 'auto' }}>
                                            <table className="table table-sm table-hover mb-0" style={{ fontSize: 12 }}>
                                                <thead style={{ background: '#f8fafc' }}>
                                                    <tr>
                                                        <th>{t('reception.article')}</th>
                                                        <th className="text-center">{t('reception.quantity')}</th>
                                                        <th className="text-center">{t('reception.unitPrice')}</th>
                                                        <th className="text-center">{t('reception.manufactureDate')}</th>
                                                        <th className="text-center">{t('reception.expirationDate')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {voirAttendu.details.map((d, i) => (
                                                        <tr key={i}>
                                                            <td className="fw-semibold">{d.designation || d.id_article}</td>
                                                            <td className="text-center">{d.quantite}</td>
                                                            <td className="text-center">{d.prix_unitaire ?? '—'}</td>
                                                            <td className="text-center text-muted">{d.date_fabrication || '—'}</td>
                                                            <td className="text-center text-muted">{d.date_expiration || '—'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                                {(voirAttendu.details || []).length === 0 && !voirAttendu.excel_data && (
                                    <p className="text-muted" style={{ fontSize: 13 }}>{t('reception.noArticle')}</p>
                                )}

                                {(() => {
                                    if (!voirAttendu.excel_data) return null;
                                    let excelParsed = null;
                                    try { excelParsed = JSON.parse(voirAttendu.excel_data); } catch { return null; }
                                    if (!excelParsed?.rows?.length) return null;
                                    return (
                                        <>
                                            <h6 className="fw-semibold mb-2 mt-3" style={{ color: '#003087', fontSize: 13 }}>
                                                <i className="bi bi-file-earmark-excel me-1" style={{ color: '#16a34a' }}></i>
                                                {t('reception.excelImported')} ({t('reception.rowCount', { count: excelParsed.rows.length })})
                                            </h6>
                                            <div style={{ overflowX: 'auto', maxHeight: 320 }}>
                                                <table className="table table-sm table-bordered mb-0" style={{ fontSize: 12 }}>
                                                    <thead style={{ background: '#f0fdf4', position: 'sticky', top: 0 }}>
                                                        <tr>
                                                            <th style={{ width: 32 }}>#</th>
                                                            {excelParsed.headers.map((h, i) => (
                                                                <th key={i} style={{ whiteSpace: 'nowrap' }}>{h || `Col ${i+1}`}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {excelParsed.rows.map((row, ri) => (
                                                            <tr key={ri}>
                                                                <td className="text-muted text-center">{ri + 1}</td>
                                                                {excelParsed.headers.map((_, ci) => (
                                                                    <td key={ci} style={{ whiteSpace: 'nowrap', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                        {row[ci] !== '' && row[ci] != null ? String(row[ci]) : <span className="text-muted">—</span>}
                                                                    </td>
                                                                ))}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </>
                                    );
                                })()}
                            </div>
                            <div className="modal-footer border-0">
                                <Link to={`/reception/modifier/${voirAttendu.id_attendu}`}
                                      state={{ attendu: voirAttendu }}
                                      className="btn btn-outline-secondary btn-sm"
                                      onClick={() => setVoirAttendu(null)}>
                                    <i className="bi bi-pencil-square me-1"></i>{t('reception.edit')}
                                </Link>
                                <button className="btn btn-primary btn-sm" onClick={() => setVoirAttendu(null)}>
                                    {t('common.close')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Panneau latéral Excel (offcanvas) ── */}
            {excelPanel && (() => {
                let parsed = null;
                try { parsed = JSON.parse(excelPanel.excel_data); } catch (_) {}
                return (
                    <>
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 1040 }}
                             onClick={() => setExcelPanel(null)} />
                        <div style={{
                            position: 'fixed', top: 0, right: 0, height: '100vh',
                            width: 'min(92vw, 780px)',
                            background: '#fff', zIndex: 1050,
                            boxShadow: '-8px 0 32px rgba(0,0,0,0.18)',
                            display: 'flex', flexDirection: 'column',
                            animation: 'slideIn .22s ease',
                        }}>
                            <style>{`@keyframes slideIn{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
                            {/* Header */}
                            <div style={{ background: '#003087', padding: '14px 24px' }}
                                 className="d-flex align-items-center justify-content-between flex-shrink-0">
                                <div>
                                    <span style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>
                                        <i className="bi bi-file-earmark-spreadsheet me-2"></i>{t('reception.excelPanel')}
                                    </span>
                                    <div style={{ color: '#93c5fd', fontSize: 12, marginTop: 2 }}>
                                        {excelPanel.client_nom} — {excelPanel.num_dossier || `${t('reception.attenduTitle')} #${excelPanel.id_attendu}`}
                                    </div>
                                </div>
                                <div className="d-flex gap-2">
                                    <button className="btn btn-sm btn-outline-light"
                                            onClick={() => { setEditExcelAttendu(excelPanel); setExcelPanel(null); }}>
                                        <i className="bi bi-pencil-square me-1"></i>{t('reception.edit')}
                                    </button>
                                    <button className="btn btn-sm btn-link text-white p-0 ms-2"
                                            onClick={() => setExcelPanel(null)}>
                                        <i className="bi bi-x-lg fs-5"></i>
                                    </button>
                                </div>
                            </div>
                            {/* Body */}
                            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                                {!parsed || !parsed.rows?.length ? (
                                    <p className="text-muted">{t('reception.noExcelData')}</p>
                                ) : (
                                    <>
                                        <div className="text-muted mb-3" style={{ fontSize: 13 }}>
                                            <i className="bi bi-table me-1"></i>
                                            {t('reception.rowCount', { count: parsed.rows.length })}
                                        </div>
                                        <div style={{ overflowX: 'auto' }}>
                                            <table className="table table-sm table-bordered table-hover mb-0" style={{ fontSize: 12 }}>
                                                <thead style={{ background: '#f0fdf4', position: 'sticky', top: 0 }}>
                                                    <tr>
                                                        <th style={{ width: 36, background: '#e8f0fe', color: '#003087' }}>#</th>
                                                        {(parsed.headers || []).map((h, i) => (
                                                            <th key={i} style={{ whiteSpace: 'nowrap', background: '#e8f0fe', color: '#003087' }}>
                                                                {h || `Col ${i + 1}`}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {parsed.rows.map((row, ri) => (
                                                        <tr key={ri}>
                                                            <td className="text-center text-muted fw-semibold"
                                                                style={{ background: '#f8fafc' }}>{ri + 1}</td>
                                                            {(parsed.headers || []).map((_, ci) => (
                                                                <td key={ci} style={{ whiteSpace: 'nowrap', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                    {row[ci] !== '' && row[ci] != null
                                                                        ? String(row[ci])
                                                                        : <span className="text-muted">—</span>}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </>
                );
            })()}
        </>
    );
}
