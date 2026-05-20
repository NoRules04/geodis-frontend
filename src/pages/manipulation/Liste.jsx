import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-qr-code';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';
import Pagination from '../../components/Pagination';

const STATUT_CFG = {
    'EN_ATTENTE'  : { bg: '#fff7ed', color: '#c2410c' },
    'VALIDE'      : { bg: '#f0fdf4', color: '#15803d' },
    'MIS_EN_PLACE': { bg: '#e0f2fe', color: '#0369a1' },
    'DISPONIBLE'  : { bg: '#f1f5f9', color: '#475569' },
};

export default function ManipulationReception() {
    const { t } = useTranslation();
    const { flash } = useFlash();
    const printRef = useRef(null);

    const FILTRES = [
        { key: 'non_valide', label: t('manipulation.toValidate'), bg: '#fff7ed', color: '#c2410c', icon: 'bi-hourglass-split' },
        { key: 'valide',     label: t('manipulation.validated'),  bg: '#f0fdf4', color: '#15803d', icon: 'bi-check2-circle'   },
        { key: 'tous',       label: t('manipulation.all'),        bg: '#f1f5f9', color: '#475569', icon: 'bi-list-ul'         },
    ];

    const [receptions,       setReceptions]       = useState([]);
    const [loading,          setLoading]          = useState(true);
    const [total,            setTotal]            = useState(0);
    const [pages,            setPages]            = useState(1);
    const [page,             setPage]             = useState(1);
    const [perPage,          setPerPage]          = useState(10);
    const [search,           setSearch]           = useState('');
    const [filtre,           setFiltre]           = useState('non_valide');
    const [expanded,         setExpanded]         = useState(new Set());
    const [saving,           setSaving]           = useState(null);
    const [qrModal,          setQrModal]          = useState(null);
    const [editQte,          setEditQte]          = useState({});
    const [savingQte,        setSavingQte]        = useState(null);
    const [printedMap,       setPrintedMap]       = useState({});
    // { [id_reception]: Set<id_detail_reception> }
    const [selectedPalettes, setSelectedPalettes] = useState({});
    // [{ palette, rec }] | null
    const [bulkPrintItems,   setBulkPrintItems]   = useState(null);

    const load = async () => {
        setLoading(true);
        try {
            const r = await api.get('/api/receptions_manipulation', {
                params: { page, per_page: perPage, search, filtre }
            });
            setReceptions(r.data.items);
            setTotal(r.data.total);
            setPages(r.data.pages);
        } catch {
            flash('danger', t('common.errorLoading'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [page, perPage, search, filtre]);

    const toggleExpand = (id) => {
        setExpanded(prev => {
            const n = new Set(prev);
            n.has(id) ? n.delete(id) : n.add(id);
            return n;
        });
    };

    const saveQte = async (id_detail, qte) => {
        if (!qte || parseInt(qte) < 1) return;
        setSavingQte(id_detail);
        try {
            await api.put(`/api/detail_reception/${id_detail}/quantite`, { quantite: parseInt(qte) });
            flash('success', t('common.saved') || '✅');
            setEditQte(prev => { const n = { ...prev }; delete n[id_detail]; return n; });
            load();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.saveError') || 'Erreur');
        } finally {
            setSavingQte(null);
        }
    };

    const valider = async (id_reception) => {
        if (!window.confirm(t('manipulation.validate') + ' ?')) return;
        setSaving(id_reception);
        try {
            await api.put(`/api/receptions/${id_reception}/valider_manipulation`);
            flash('success', '✅');
            load();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.errorLoading'));
        } finally {
            setSaving(null);
        }
    };

    // ── Sélection palettes ────────────────────────────────────────────────

    const getSelected = (id_rec) => selectedPalettes[id_rec] || new Set();

    const togglePalette = (id_rec, id_detail) => {
        setSelectedPalettes(prev => {
            const s = new Set(prev[id_rec] || []);
            s.has(id_detail) ? s.delete(id_detail) : s.add(id_detail);
            return { ...prev, [id_rec]: s };
        });
    };

    const toggleSelectAll = (id_rec, palettes) => {
        const eligible = palettes.filter(p => p.code_qr).map(p => p.id_detail_reception);
        setSelectedPalettes(prev => {
            const current = prev[id_rec] || new Set();
            const allSelected = eligible.length > 0 && eligible.every(id => current.has(id));
            return { ...prev, [id_rec]: allSelected ? new Set() : new Set(eligible) };
        });
    };

    // ── Impression groupée ────────────────────────────────────────────────

    const openBulkPrint = (id_rec, rec) => {
        const sel = getSelected(id_rec);
        const items = (rec.palettes || [])
            .filter(p => p.code_qr && sel.has(p.id_detail_reception))
            .map(p => ({ palette: p, rec }));
        if (!items.length) return;
        setBulkPrintItems(items);
    };

    const confirmBulkPrint = (items) => {
        // Marquer toutes les palettes comme imprimées (accumulation correcte dans le même Set)
        setPrintedMap(prev => {
            const next = { ...prev };
            items.forEach(({ palette, rec }) => {
                // Utiliser next[...] (pas prev[...]) pour accumuler correctement les itérations
                const s = new Set(next[rec.id_reception] || []);
                s.add(palette.id_detail_reception);
                next[rec.id_reception] = s;
            });
            return next;
        });
        // Fermer le modal avant d'imprimer pour que le bouton Valider soit visible
        setBulkPrintItems(null);
        // Injecter CSS impression temporaire
        const styleId = 'bulk-print-style';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.innerHTML = `
                @media print {
                    body > * { visibility: hidden !important; }
                    #bulk-print-area, #bulk-print-area * { visibility: visible !important; }
                    #bulk-print-area {
                        position: fixed !important;
                        top: 0; left: 0;
                        width: 100%;
                        padding: 12px;
                        background: white;
                    }
                }
            `;
            document.head.appendChild(style);
        }
        setTimeout(() => {
            window.print();
            setTimeout(() => document.getElementById(styleId)?.remove(), 1500);
        }, 100);
    };

    // ── Helpers UI ────────────────────────────────────────────────────────

    const statutBadge = (statut) => {
        const cfg = STATUT_CFG[statut] || { bg: '#f1f5f9', color: '#475569' };
        const labelKey = {
            'EN_ATTENTE'  : 'manipulation.pending',
            'VALIDE'      : 'manipulation.validated',
            'MIS_EN_PLACE': 'manipulation.placed',
            'DISPONIBLE'  : 'manipulation.available',
        }[statut];
        return (
            <span className="badge" style={{ background: cfg.bg, color: cfg.color, fontSize: 10, padding: '3px 7px' }}>
                {labelKey ? t(labelKey) : statut}
            </span>
        );
    };

    const LabelCard = ({ palette, rec }) => (
        <div style={{ border: '2px solid #003087', borderRadius: 12, padding: 14, background: '#fff', breakInside: 'avoid' }}>
            <div className="fw-bold mb-1" style={{ color: '#003087', fontSize: 11, letterSpacing: 1 }}>
                GEODIS · {rec.rec_num}
            </div>
            <hr style={{ margin: '6px 0', borderColor: '#003087' }} />
            <div className="d-flex gap-3 align-items-start">
                <div style={{ flexShrink: 0 }}>
                    <QRCode value={palette.code_qr} size={90} level="M" />
                </div>
                <table style={{ width: '100%', fontSize: 11, textAlign: 'left', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr>
                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('manipulation.client')} :</td>
                            <td style={{ fontWeight: 700, paddingBottom: 4 }}>{rec.client_nom}</td>
                        </tr>
                        <tr>
                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('manipulation.article')} :</td>
                            <td style={{ fontWeight: 600, paddingBottom: 4 }}>{palette.designation}</td>
                        </tr>
                        <tr>
                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('manipulation.qty')} :</td>
                            <td style={{ fontWeight: 700, color: '#16a34a', paddingBottom: 4 }}>
                                {palette.quantite_recue} {palette.unite}
                            </td>
                        </tr>
                        <tr>
                            <td style={{ color: '#666', paddingRight: 6 }}>{t('manipulation.palette')} :</td>
                            <td style={{ fontWeight: 600 }}>#{palette.num_palette}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <hr style={{ margin: '6px 0', borderStyle: 'dashed', borderColor: '#ccc' }} />
            <code style={{ fontSize: 10, color: '#475569', wordBreak: 'break-all' }}>
                {palette.code_qr}
            </code>
            <div style={{ marginTop: 4, fontSize: 9, color: '#999' }}>
                {rec.rec_num} · {rec.date_reception}
            </div>
        </div>
    );

    return (
        <>
            {/* En-tête */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-clipboard2-check me-2"></i>{t('sidebar.manipulation')}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {t('manipulation.subtitle')}
                    </span>
                </div>
                <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 10 }}>
                    <div className="text-muted" style={{ fontSize: 11 }}>{t('common.total')}</div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#003087' }}>{total}</div>
                </div>
            </div>

            {/* Filtres + Recherche */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="d-flex gap-2 mb-2 flex-wrap">
                    {FILTRES.map(f => (
                        <button key={f.key}
                                onClick={() => { setFiltre(f.key); setPage(1); }}
                                className="btn btn-sm"
                                style={{
                                    background: filtre === f.key ? f.color : f.bg,
                                    color: filtre === f.key ? '#fff' : f.color,
                                    border: `1px solid ${f.color}`,
                                    borderRadius: 20, fontWeight: filtre === f.key ? 600 : 400
                                }}>
                            <i className={`bi ${f.icon} me-1`}></i>{f.label}
                        </button>
                    ))}
                </div>
                <div className="input-group">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={e => { setSearch(e.target.value); setPage(1); }}
                           className="form-control border-start-0"
                           placeholder={t('common.search')} />
                    {search && (
                        <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>
                            <i className="bi bi-x"></i>
                        </button>
                    )}
                </div>
            </div>

            {loading ? <Spinner /> : receptions.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <i className="bi bi-clipboard2-x" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                    <p className="mt-2">{t('manipulation.noReception')}</p>
                </div>
            ) : (
                <>
                    <div className="d-flex flex-column gap-3 mb-3">
                        {receptions.map(rec => {
                            const isOpen      = expanded.has(rec.id_reception);
                            const isSaving    = saving === rec.id_reception;
                            const validated   = !!rec.date_validation;
                            const palettes    = rec.palettes || [];
                            const printedSet  = printedMap[rec.id_reception] || new Set();
                            const nbImprimees = palettes.filter(p => !!p.code_qr && printedSet.has(p.id_detail_reception)).length;
                            const toutesEtiquettees = palettes.length > 0
                                && palettes.every(p => !!p.code_qr)
                                && palettes.every(p => printedSet.has(p.id_detail_reception));

                            const sel         = getSelected(rec.id_reception);
                            const eligible    = palettes.filter(p => p.code_qr);
                            const allChecked  = eligible.length > 0 && eligible.every(p => sel.has(p.id_detail_reception));
                            const someChecked = eligible.some(p => sel.has(p.id_detail_reception));
                            const nbSelected  = eligible.filter(p => sel.has(p.id_detail_reception)).length;

                            return (
                                <div key={rec.id_reception} className="card border-0 shadow-sm"
                                     style={{ borderRadius: 14, overflow: 'hidden',
                                              borderLeft: validated ? '4px solid #16a34a' : '4px solid #f59e0b' }}>

                                    {/* En-tête carte */}
                                    <div className="px-4 py-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
                                         style={{ background: validated ? '#f0fdf4' : '#fffbeb', cursor: 'pointer' }}
                                         onClick={() => toggleExpand(rec.id_reception)}>
                                        <div className="d-flex align-items-center gap-3 flex-wrap">
                                            <div>
                                                <div style={{ fontSize: 10, color: '#888', letterSpacing: 1 }}>{t('reception.receptionNum')}</div>
                                                <div style={{ fontWeight: 800, fontSize: 18, color: '#003087' }}>{rec.rec_num}</div>
                                            </div>
                                            <div style={{ width: 1, height: 36, background: '#e2e8f0' }}></div>
                                            <div>
                                                <div style={{ fontSize: 10, color: '#888' }}>{t('manipulation.client')}</div>
                                                <div style={{ fontWeight: 600 }}>{rec.client_nom || '—'}</div>
                                            </div>
                                            <div style={{ width: 1, height: 36, background: '#e2e8f0' }}></div>
                                            <div>
                                                <div style={{ fontSize: 10, color: '#888' }}>{t('sortie.date')}</div>
                                                <div>{rec.date_reception || '—'}</div>
                                            </div>
                                            <span className="badge px-2 py-1" style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                <i className="bi bi-boxes me-1"></i>{rec.nb_palettes} palette{rec.nb_palettes > 1 ? 's' : ''}
                                            </span>
                                            {validated && (
                                                <span className="badge px-2 py-1" style={{ background: '#dcfce7', color: '#15803d', fontSize: 11 }}>
                                                    <i className="bi bi-check2-circle me-1"></i>{t('manipulation.validatedOn')} {rec.date_validation}
                                                </span>
                                            )}
                                        </div>
                                        <div className="d-flex align-items-center gap-2" onClick={e => e.stopPropagation()}>
                                            {/* Bouton impression groupée */}
                                            {!validated && nbSelected > 0 && (
                                                <button
                                                    className="btn btn-sm fw-semibold"
                                                    style={{ borderRadius: 8, background: '#1d4ed8', color: '#fff', border: 'none' }}
                                                    onClick={() => openBulkPrint(rec.id_reception, rec)}>
                                                    <i className="bi bi-printer me-1"></i>
                                                    {t('manipulation.printSelected', { count: nbSelected })}
                                                </button>
                                            )}
                                            {!validated && (
                                                <div className="d-flex flex-column align-items-end gap-1">
                                                    {!toutesEtiquettees && palettes.length > 0 && (
                                                        <span style={{ fontSize: 11, color: '#c2410c' }}>
                                                            <i className="bi bi-exclamation-circle me-1"></i>
                                                            {nbImprimees}/{palettes.length} {t('manipulation.label')}
                                                        </span>
                                                    )}
                                                    <button
                                                        className="btn btn-success btn-sm fw-semibold"
                                                        style={{ borderRadius: 8, opacity: toutesEtiquettees ? 1 : 0.55 }}
                                                        disabled={isSaving || !toutesEtiquettees}
                                                        title={!toutesEtiquettees ? t('manipulation.labelAll') : ''}
                                                        onClick={e => { e.stopPropagation(); valider(rec.id_reception); }}>
                                                        {isSaving
                                                            ? <><span className="spinner-border spinner-border-sm me-1" />{t('manipulation.validating')}</>
                                                            : <><i className="bi bi-check2-all me-1"></i>{t('manipulation.validate')}</>
                                                        }
                                                    </button>
                                                </div>
                                            )}
                                            <i className={`bi ${isOpen ? 'bi-chevron-up' : 'bi-chevron-down'} text-muted`}
                                               onClick={() => toggleExpand(rec.id_reception)}
                                               style={{ cursor: 'pointer' }}></i>
                                        </div>
                                    </div>

                                    {/* Tableau palettes */}
                                    {isOpen && (
                                        <div style={{ overflowX: 'auto' }}>
                                            <table className="table table-sm mb-0 align-middle" style={{ fontSize: 13 }}>
                                                <thead style={{ background: '#f8fafc' }}>
                                                    <tr>
                                                        {/* Checkbox "Tout sélectionner" */}
                                                        <th className="ps-3 py-2" style={{ width: 44 }}>
                                                            {eligible.length > 0 && (
                                                                <div className="d-flex align-items-center gap-1">
                                                                    <input
                                                                        type="checkbox"
                                                                        className="form-check-input mt-0"
                                                                        checked={allChecked}
                                                                        ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                                                                        onChange={() => toggleSelectAll(rec.id_reception, palettes)}
                                                                        title={allChecked ? t('manipulation.deselectAll') : t('manipulation.selectAll')}
                                                                        style={{ cursor: 'pointer' }}
                                                                    />
                                                                </div>
                                                            )}
                                                        </th>
                                                        <th className="py-2 text-muted fw-semibold" style={{ width: 50 }}>#</th>
                                                        <th className="py-2 text-muted fw-semibold">{t('manipulation.article')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 130 }}>{t('manipulation.qtyReceived')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('manipulation.entryDate')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('manipulation.stockStatus')}</th>
                                                        <th className="pe-4 py-2 text-muted fw-semibold text-end" style={{ width: 130 }}>{t('manipulation.label')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {palettes.map(plt => {
                                                        const isSelected = sel.has(plt.id_detail_reception);
                                                        return (
                                                            <tr key={plt.id_detail_reception}
                                                                style={{
                                                                    borderLeft: '3px solid transparent',
                                                                    background: isSelected ? '#eff6ff' : undefined
                                                                }}>
                                                                {/* Checkbox palette */}
                                                                <td className="ps-3">
                                                                    {plt.code_qr ? (
                                                                        <input
                                                                            type="checkbox"
                                                                            className="form-check-input mt-0"
                                                                            checked={isSelected}
                                                                            onChange={() => togglePalette(rec.id_reception, plt.id_detail_reception)}
                                                                            style={{ cursor: 'pointer' }}
                                                                        />
                                                                    ) : null}
                                                                </td>
                                                                <td>
                                                                    <span className="badge" style={{ background: '#003087', fontSize: 10, minWidth: 24 }}>
                                                                        {plt.num_palette}
                                                                    </span>
                                                                </td>
                                                                <td>
                                                                    <div className="fw-semibold">{plt.designation}</div>
                                                                    <div className="text-muted" style={{ fontSize: 11 }}>{plt.unite}</div>
                                                                </td>
                                                                <td className="text-center">
                                                                    <div className="d-flex align-items-center justify-content-center gap-1">
                                                                        <input
                                                                            type="number" min="1"
                                                                            className="form-control form-control-sm text-center fw-bold"
                                                                            style={{ width: 70, color: '#16a34a', borderColor: editQte[plt.id_detail_reception] !== undefined ? '#f59e0b' : '#dee2e6' }}
                                                                            value={editQte[plt.id_detail_reception] !== undefined ? editQte[plt.id_detail_reception] : plt.quantite_recue}
                                                                            onChange={e => setEditQte(prev => ({ ...prev, [plt.id_detail_reception]: e.target.value }))}
                                                                        />
                                                                        {editQte[plt.id_detail_reception] !== undefined && String(editQte[plt.id_detail_reception]) !== String(plt.quantite_recue) && (
                                                                            <button
                                                                                className="btn btn-sm btn-success py-0 px-1"
                                                                                disabled={savingQte === plt.id_detail_reception}
                                                                                onClick={() => saveQte(plt.id_detail_reception, editQte[plt.id_detail_reception])}>
                                                                                {savingQte === plt.id_detail_reception
                                                                                    ? <span className="spinner-border spinner-border-sm" style={{ width: 12, height: 12 }} />
                                                                                    : <i className="bi bi-check-lg"></i>
                                                                                }
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                    {plt.unite && <div className="text-muted" style={{ fontSize: 10 }}>{plt.unite}</div>}
                                                                </td>
                                                                <td className="text-center text-muted" style={{ fontSize: 12 }}>{plt.date_entree || '—'}</td>
                                                                <td className="text-center">
                                                                    {plt.stock_statut ? statutBadge(plt.stock_statut) : <span className="text-muted">—</span>}
                                                                </td>
                                                                <td className="pe-4 text-end">
                                                                    {plt.code_qr ? (
                                                                        <button
                                                                            className={`btn btn-sm ${printedSet.has(plt.id_detail_reception) ? 'btn-success' : 'btn-outline-secondary'}`}
                                                                            style={{ borderRadius: 8, fontSize: 11 }}
                                                                            onClick={() => {
                                                                                setPrintedMap(prev => {
                                                                                    const s = new Set(prev[rec.id_reception] || []);
                                                                                    s.add(plt.id_detail_reception);
                                                                                    return { ...prev, [rec.id_reception]: s };
                                                                                });
                                                                                setQrModal({ palette: plt, rec });
                                                                            }}>
                                                                            <i className={`bi ${printedSet.has(plt.id_detail_reception) ? 'bi-check-circle' : 'bi-qr-code'} me-1`}></i>
                                                                            {t('manipulation.label')}
                                                                        </button>
                                                                    ) : (
                                                                        <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>

                                            {/* Barre de sélection rapide sous le tableau */}
                                            {!validated && eligible.length > 0 && (
                                                <div className="px-3 py-2 d-flex align-items-center gap-2 flex-wrap"
                                                     style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                                                    <button
                                                        className="btn btn-sm btn-outline-secondary"
                                                        style={{ borderRadius: 20, fontSize: 12 }}
                                                        onClick={() => toggleSelectAll(rec.id_reception, palettes)}>
                                                        <i className={`bi ${allChecked ? 'bi-dash-square' : 'bi-check-square'} me-1`}></i>
                                                        {allChecked ? t('manipulation.deselectAll') : t('manipulation.selectAll')}
                                                        <span className="ms-1 text-muted">({eligible.length})</span>
                                                    </button>
                                                    {nbSelected > 0 && (
                                                        <button
                                                            className="btn btn-sm fw-semibold"
                                                            style={{ borderRadius: 20, fontSize: 12, background: '#1d4ed8', color: '#fff', border: 'none' }}
                                                            onClick={() => openBulkPrint(rec.id_reception, rec)}>
                                                            <i className="bi bi-printer me-1"></i>
                                                            {t('manipulation.printSelected', { count: nbSelected })}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <Pagination page={page} perPage={perPage} total={total} pages={pages}
                                onPageChange={setPage} onPerPageChange={setPerPage} />
                </>
            )}

            {/* ── Modal étiquette unique ─────────────────────────────────── */}
            {qrModal && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 2000 }}
                     onClick={() => setQrModal(null)}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 380 }}
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                                    <i className="bi bi-qr-code me-2"></i>
                                    {t('manipulation.labelTitle')} #{qrModal.palette.num_palette}
                                </h6>
                                <button className="btn-close" onClick={() => setQrModal(null)}></button>
                            </div>
                            <div className="modal-body text-center" id="qr-print-zone">
                                <LabelCard palette={qrModal.palette} rec={qrModal.rec} />
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm" onClick={() => setQrModal(null)}>
                                    {t('common.cancel')}
                                </button>
                                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                                    <i className="bi bi-printer me-1"></i>{t('common.print')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Modal impression groupée ───────────────────────────────── */}
            {bulkPrintItems && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.6)', zIndex: 2100 }}
                     onClick={() => setBulkPrintItems(null)}>
                    <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-2">
                                <div>
                                    <h6 className="modal-title fw-bold mb-0" style={{ color: '#003087' }}>
                                        <i className="bi bi-printer me-2"></i>
                                        {t('manipulation.bulkPrintTitle', { count: bulkPrintItems.length })}
                                    </h6>
                                    <small className="text-muted">{bulkPrintItems[0]?.rec?.client_nom}</small>
                                </div>
                                <button className="btn-close" onClick={() => setBulkPrintItems(null)}></button>
                            </div>
                            <div className="modal-body p-3">
                                <div id="bulk-print-area"
                                     style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                                    {bulkPrintItems.map(({ palette, rec }) => (
                                        <LabelCard key={palette.id_detail_reception} palette={palette} rec={rec} />
                                    ))}
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0 d-flex justify-content-between">
                                <span className="text-muted" style={{ fontSize: 12 }}>
                                    <i className="bi bi-info-circle me-1"></i>
                                    {bulkPrintItems.length} étiquette{bulkPrintItems.length > 1 ? 's' : ''} · {bulkPrintItems[0]?.rec?.rec_num}
                                </span>
                                <div className="d-flex gap-2">
                                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setBulkPrintItems(null)}>
                                        {t('common.cancel')}
                                    </button>
                                    <button className="btn btn-primary btn-sm fw-semibold"
                                            onClick={() => confirmBulkPrint(bulkPrintItems)}>
                                        <i className="bi bi-printer me-1"></i>
                                        {t('manipulation.printAll')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
