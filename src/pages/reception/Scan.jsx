import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-qr-code';
import Barcode from 'react-barcode';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';

const todayISO = () => new Date().toISOString().split('T')[0];

export default function ReceptionScan() {
    const { t }     = useTranslation();
    const { id }    = useParams();
    const navigate  = useNavigate();
    const location  = useLocation();
    const returnTo  = location.state?.returnTo  || '/receptions';
    const initDate  = location.state?.dateEntree || todayISO();
    const { flash } = useFlash();

    const [reception,       setReception]       = useState(null);
    const [loading,         setLoading]         = useState(true);
    const [selectedArticle, setSelectedArticle] = useState(null); // ouvre le modal
    const [qrDetail,        setQrDetail]        = useState(null);
    const [showScanner,     setShowScanner]     = useState(false);
    const [submitting,      setSubmitting]      = useState(false);
    const [saving,          setSaving]          = useState(false);
    const [clotures,        setClotures]        = useState(new Set()); // ids d'articles clôturés manuellement

    const [scanForm, setScanForm] = useState({
        nombre_palettes: '1',
        qte_par_palette: '0',
        date_entree:     initDate,
    });

    const [codeManuel, setCodeManuel] = useState('');
    const [scanError,  setScanError]  = useState(null);
    const scannerRef = useRef(null);

    const load = async () => {
        try {
            const r = await api.get(`/api/receptions/${id}`);
            setReception(r.data);
        } catch {
            flash('danger', t('common.errorLoading'));
            navigate('/receptions');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [id]);

    useEffect(() => {
        if (!showScanner || loading) return;
        if (!window.Html5QrcodeScanner) {
            const s = document.createElement('script');
            s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
            s.onload = initScanner;
            document.body.appendChild(s);
        } else {
            initScanner();
        }
        return () => {
            if (scannerRef.current) {
                try { scannerRef.current.clear(); } catch (_) {}
                scannerRef.current = null;
            }
        };
    }, [showScanner, loading]);

    const initScanner = () => {
        if (!window.Html5QrcodeScanner) return;
        try {
            scannerRef.current = new window.Html5QrcodeScanner('reader', { fps: 10, qrbox: { width: 220, height: 220 } });
            scannerRef.current.render((decoded) => { setCodeManuel(decoded); handleScan(decoded); }, () => {});
        } catch (_) {}
    };

    const handleScan = (code) => {
        const val = (code || codeManuel).trim();
        if (!val) return;
        setScanError(null);
        const details = reception?.attendu_details || [];
        try {
            const parsed    = JSON.parse(val);
            const idArticle = parsed?.T === 'A' ? parsed.IA : parsed?.T === 'G' ? parsed.I : null;
            if (idArticle) {
                if (parsed.T === 'A' && parsed.RI && parsed.RI !== parseInt(id)) {
                    setScanError(t('scan.wrongReception', { id: parsed.RI }));
                    return;
                }
                const detail = details.find(d => d.id_article === idArticle);
                if (detail) {
                    openModal(detail);
                } else {
                    setScanError(t('scan.articleNotFound'));
                }
                return;
            }
        } catch (_) {}
        let detail = details.find(d => d.code_barre && d.code_barre === val);
        if (!detail) detail = details.find(d => d.code_barre && d.code_barre.toLowerCase() === val.toLowerCase());
        if (detail) { openModal(detail); return; }
        setScanError(t('scan.codeNotFound', { code: val.substring(0, 40) + (val.length > 40 ? '...' : '') }));
    };

    const openModal = (detail) => {
        setScanError(null);
        setSelectedArticle(detail);
        setScanForm(prev => ({ nombre_palettes: '1', qte_par_palette: '0', date_entree: prev.date_entree }));
    };

    const closeModal = () => setSelectedArticle(null);

    const getClientPrefix = () => {
        const alpha = (reception?.client_nom || 'XXX').replace(/[^A-Za-z]/g, '').toUpperCase();
        return (alpha.slice(0, 3) || 'XXX').padEnd(3, 'X');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedArticle) return;
        const nbPalettes    = parseInt(scanForm.nombre_palettes || 1);
        const qteParPalette = parseInt(scanForm.qte_par_palette || 0);
        if (nbPalettes < 1)    { flash('danger', t('scan.paletteMin')); return; }
        if (qteParPalette < 1) { flash('danger', t('scan.qtyMin')); return; }

        const clientPrefix = getClientPrefix();
        const currentCount = (reception.details || []).length;
        const isExcelOnly  = !selectedArticle.id_article;

        setSubmitting(true);
        try {
            for (let i = 0; i < nbPalettes; i++) {
                const pltNum  = currentCount + i + 1;
                const qrValue = `${clientPrefix}R${id}PLT${pltNum}Q${qteParPalette}`;
                await api.post(`/api/scan/${id}`, {
                    id_article:     selectedArticle.id_article || null,
                    designation:    isExcelOnly ? selectedArticle.designation : undefined,
                    item_code:      isExcelOnly ? (selectedArticle.item_code || '') : undefined,
                    qte_attendue:   isExcelOnly ? (selectedArticle.quantite_attendue ?? (nbPalettes * qteParPalette)) : undefined,
                    quantite_recue: qteParPalette,
                    code_qr:        qrValue,
                    date_entree:    scanForm.date_entree,
                });
            }
            await load();
            flash('success', t('scan.paletteSaved', { count: nbPalettes }));
            closeModal();
            setCodeManuel('');
        } catch (err) {
            flash('danger', err.response?.data?.error || t('scan.saveError'));
        } finally {
            setSubmitting(false);
        }
    };

    const cloturerArticle = (d) => {
        const key = d.id_detail_attendu || d.designation;
        setClotures(prev => { const n = new Set(prev); n.add(key); return n; });
        closeModal();
        flash('warning', t('scan.articleClosed', { name: d.designation }));
    };

    const validerReception = async () => {
        if (!window.confirm(t('scan.closeConfirm'))) return;
        setSaving(true);
        try {
            const resp = await api.post(`/api/receptions/${id}/valider`);
            if (resp.data.statut === 'partiel') {
                flash('warning', t('scan.closedPartial', { count: resp.data.pieces_manquantes }));
            } else {
                flash('success', t('scan.closedComplete'));
            }
            navigate(returnTo);
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.errorLoading'));
        } finally {
            setSaving(false);
        }
    };

    const buildQrData = (detail) => JSON.stringify({
        T: 'A', RI: parseInt(id), IA: detail.id_article || 0,
        IDA: detail.id_detail_attendu || 0, A: detail.designation,
        C: reception?.client_nom, Q: detail.deja_recu, U: detail.unite
    });

    if (loading || !reception) return <Spinner />;

    const isTermine      = reception.statut === 'termine';
    const attenduDetails = reception.attendu_details || [];

    // ── Fusion Excel + attendu_details ──
    const mergedArticles = (() => {
        const norm = s => String(s || '').toLowerCase().trim().normalize('NFD').replace(/[̀-ͯ]/g, '');
        const COL_DES  = ['designation','designation article','libelle article','libelle','nom article','produit'];
        const COL_QTE  = ['quantite','qte','qty','quantity'];
        const COL_CODE = ['code article','code barre','codebarre','barcode','item code','reference','sku','code'];
        const matchCol = (headers, variants) =>
            headers.findIndex(h => variants.some(v => norm(h) === norm(v) || norm(h).includes(norm(v))));

        let excelRows = [];
        if (reception.excel_data) {
            try {
                const { headers, rows } = JSON.parse(reception.excel_data);
                if (rows && rows.length > 0) {
                    let desIdx = matchCol(headers || [], COL_DES);
                    let qteIdx = matchCol(headers || [], COL_QTE);
                    const sample  = rows.slice(0, Math.min(5, rows.length));
                    const numCols = headers ? headers.length : (sample[0]?.length || 0);
                    if (desIdx === -1) {
                        let bestCol = -1, bestLen = 0;
                        for (let ci = 0; ci < numCols; ci++) {
                            const vals = sample.map(r => String(r[ci] || ''));
                            if (vals.every(v => /^\d{4}-\d{2}-\d{2}/.test(v))) continue;
                            if (vals.every(v => !isNaN(parseFloat(v)) && v.trim() !== '')) continue;
                            if (new Set(vals).size <= 1) continue;
                            const avg = vals.reduce((s, v) => s + v.length, 0) / vals.length;
                            if (avg > bestLen) { bestLen = avg; bestCol = ci; }
                        }
                        if (bestLen > 3) desIdx = bestCol;
                    }
                    if (qteIdx === -1) {
                        for (let ci = numCols - 1; ci >= 0; ci--) {
                            const vals = sample.map(r => r[ci]);
                            if (vals.every(v => typeof v === 'number' || (!isNaN(parseInt(v)) && String(v).trim() !== ''))) {
                                qteIdx = ci; break;
                            }
                        }
                    }
                    const codeIdx = matchCol(headers || [], COL_CODE);
                    if (desIdx >= 0) {
                        excelRows = rows.map(row => ({
                            designation:    String(row[desIdx]  || '').trim(),
                            quantite_excel: qteIdx  >= 0 ? (parseInt(row[qteIdx])  || 1) : 1,
                            item_code:      codeIdx >= 0 ? String(row[codeIdx] || '').trim() : '',
                        })).filter(r => r.designation);
                    }
                }
            } catch (_) {}
        }

        if (excelRows.length === 0) return attenduDetails;

        const detailMap = {};
        for (const d of attenduDetails) detailMap[norm(d.designation)] = d;
        const excelMap = {};
        for (const exRow of excelRows) {
            const key = norm(exRow.designation);
            excelMap[key] = excelMap[key]
                ? { ...excelMap[key], quantite_excel: excelMap[key].quantite_excel + exRow.quantite_excel }
                : { ...exRow };
        }
        const merged = [];
        const seen   = new Set();
        for (const key of Object.keys(excelMap)) {
            if (seen.has(key)) continue;
            seen.add(key);
            const exRow = excelMap[key];
            merged.push(detailMap[key] || {
                id_article: null, id_detail_attendu: null,
                designation: exRow.designation, quantite_attendue: exRow.quantite_excel,
                deja_recu: 0, reste: exRow.quantite_excel,
                unite: '', categorie: '', code_barre: '', item_code: exRow.item_code || '',
                _excel_only: true,
            });
        }
        for (const d of attenduDetails) {
            if (!seen.has(norm(d.designation))) merged.push(d);
        }
        return merged;
    })();

    const totalComplet = mergedArticles.filter(d => {
        const key = d.id_detail_attendu || d.designation;
        if ((d.reste === 0 && !d._excel_only) || clotures.has(key)) return true;
        if (isTermine && d.deja_recu > 0) return true; // partiel accepté en clôture
        return false;
    }).length;
    const totalPartiels = mergedArticles.filter(d => {
        const key = d.id_detail_attendu || d.designation;
        return !isTermine && !d._excel_only && d.deja_recu > 0 && d.reste !== 0 && !clotures.has(key);
    }).length;

    // ── Données du modal ──
    const isPartiel   = selectedArticle && selectedArticle.deja_recu > 0;
    const qteRef      = selectedArticle
        ? (isPartiel ? selectedArticle.reste : selectedArticle.quantite_attendue)
        : 0;
    const totalRecuModal = parseInt(scanForm.nombre_palettes || 1) * parseInt(scanForm.qte_par_palette || 0);
    const ecartModal  = selectedArticle ? totalRecuModal - (selectedArticle.reste || 0) : 0;

    return (
        <>
            {/* ── Bannière clôturée ── */}
            {isTermine && (
                <div className="alert d-flex align-items-center gap-2 mb-3"
                     style={{ background: '#f0fdf4', border: '1.5px solid #16a34a', borderRadius: 12, color: '#15803d' }}>
                    <i className="bi bi-lock-fill fs-5"></i>
                    <div>
                        {t('scan.closedBanner')}
                    </div>
                </div>
            )}

            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-box-seam me-2"></i>{t('scan.receptionTitle', { id })}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {reception.client_nom} · {reception.entrepot_nom} · {reception.date_reception}
                    </span>
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="badge px-3 py-2" style={{ background: '#e8f0fe', color: '#003087', fontSize: 12 }}>
                        <i className="bi bi-check2-circle me-1"></i>{totalComplet}/{mergedArticles.filter(d => !d._excel_only).length} {t('scan.completeBadge')}
                    </span>
                    {totalPartiels > 0 && (
                        <span className="badge px-3 py-2" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: 12 }}>
                            <i className="bi bi-hourglass-split me-1"></i>{totalPartiels} {t('scan.partialBadge')}
                        </span>
                    )}
                </div>
            </div>

            {/* ── Tableau articles — pleine largeur ── */}
            <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                <div className="px-3 pt-3 pb-2 d-flex justify-content-between align-items-center"
                     style={{ borderBottom: '1px solid #f0f0f0' }}>
                    <h6 className="mb-0 fw-bold" style={{ color: '#003087' }}>
                        <i className="bi bi-list-check me-2"></i>{t('scan.expectedArticles')}
                    </h6>
                    <small className="text-muted">{t('scan.articleCount', { count: mergedArticles.length })}</small>
                </div>

                <div style={{ overflowX: 'auto' }}>
                    <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                        <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                            <tr>
                                <th className="ps-3 py-3 text-muted fw-semibold">{t('reception.article')}</th>
                                <th className="py-3 text-muted fw-semibold text-center" style={{ width: 90 }}>{t('scan.colExpected')}</th>
                                <th className="py-3 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('scan.colReceived')}</th>
                                <th className="py-3 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('scan.colGap')}</th>
                                <th className="py-3 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('reception.status')}</th>
                                <th className="pe-3 py-3 text-muted fw-semibold text-end" style={{ width: 160 }}>{t('common.actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {mergedArticles.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center text-muted py-5">
                                        {t('scan.noArticle')}
                                    </td>
                                </tr>
                            ) : mergedArticles.map((d, idx) => {
                                const key      = d.id_detail_attendu || d.designation;
                                const cloture  = clotures.has(key);
                                const complet  = (d.reste === 0 && !d._excel_only) || cloture;
                                const partiel  = !complet && d.deja_recu > 0;
                                const ecart    = d.deja_recu - (d.quantite_attendue || 0);
                                const locked   = complet || isTermine;

                                return (
                                    <tr key={d.id_detail_attendu || `excel-${idx}`} style={{
                                        background: cloture    ? '#f0fdf4'
                                                  : partiel    ? '#f0f9ff'
                                                  : d._excel_only ? '#fffbeb'
                                                  : undefined,
                                        borderLeft: cloture    ? '3px solid #16a34a'
                                                  : partiel    ? '3px solid #0ea5e9'
                                                  : d._excel_only ? '3px solid #f59e0b'
                                                  : '3px solid transparent'
                                    }}>
                                        {/* Article */}
                                        <td className="ps-3">
                                            <div className="fw-semibold">{d.designation}</div>
                                            <div className="text-muted" style={{ fontSize: 11 }}>
                                                {d.code_barre || d.item_code
                                                    ? <code style={{ fontSize: 10 }}>{d.code_barre || d.item_code}</code>
                                                    : null}
                                                {d.categorie ? ` · ${d.categorie}` : ''}
                                                {d._excel_only && (
                                                    <span className="badge ms-1"
                                                          style={{ background: '#fef3c7', color: '#92400e', fontSize: 9 }}>
                                                        Excel
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Attendu */}
                                        <td className="text-center fw-bold" style={{ color: '#003087' }}>
                                            {d.quantite_attendue}
                                            {d.unite && <span className="text-muted ms-1" style={{ fontSize: 10, fontWeight: 400 }}>{d.unite}</span>}
                                        </td>

                                        {/* Reçu */}
                                        <td className="text-center fw-bold" style={{ color: '#16a34a' }}>
                                            {d.deja_recu}
                                            {d.unite && <span className="text-muted ms-1" style={{ fontSize: 10, fontWeight: 400 }}>{d.unite}</span>}
                                        </td>

                                        {/* Écart */}
                                        <td className="text-center">
                                            {d.deja_recu === 0 ? (
                                                <span className="text-muted" style={{ fontSize: 12 }}>—</span>
                                            ) : ecart > 0 ? (
                                                <span className="badge px-2 py-1" style={{ background: '#fff7ed', color: '#c2410c', fontSize: 11, border: '1px solid #fed7aa' }}>
                                                    <i className="bi bi-exclamation-triangle me-1"></i>{t('scan.surplus', { value: ecart })}
                                                </span>
                                            ) : ecart < 0 ? (
                                                <span className="badge px-2 py-1" style={{ background: '#fef2f2', color: '#dc2626', fontSize: 11, border: '1px solid #fecaca' }}>
                                                    <i className="bi bi-arrow-down me-1"></i>{t('scan.missing', { value: ecart })}
                                                </span>
                                            ) : (
                                                <span className="badge px-2 py-1" style={{ background: '#f0fdf4', color: '#16a34a', fontSize: 11, border: '1px solid #86efac' }}>
                                                    <i className="bi bi-check-lg me-1"></i>{t('scan.exact')}
                                                </span>
                                            )}
                                        </td>

                                        {/* Statut */}
                                        <td className="text-center">
                                            {d._excel_only && d.deja_recu === 0
                                                ? <span className="badge" style={{ background: '#fef3c7', color: '#92400e', fontSize: 10 }}>{t('scan.statusNotReceived')}</span>
                                                : cloture
                                                ? <span className="badge" style={{ background: '#dcfce7', color: '#15803d', fontSize: 10 }}><i className="bi bi-lock me-1"></i>{t('scan.statusClosed')}</span>
                                                : complet
                                                ? <span className="badge bg-success" style={{ fontSize: 10 }}><i className="bi bi-check-all me-1"></i>{t('scan.statusComplete')}</span>
                                                : isTermine && partiel
                                                ? <span className="badge" style={{ background: '#dcfce7', color: '#15803d', fontSize: 10 }}><i className="bi bi-check-circle me-1"></i>{t('scan.statusClosedGap')}</span>
                                                : isTermine && d.deja_recu === 0
                                                ? <span className="badge" style={{ background: '#fef2f2', color: '#dc2626', fontSize: 10 }}><i className="bi bi-x-circle me-1"></i>{t('scan.statusNotReceived')}</span>
                                                : partiel
                                                ? <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', fontSize: 10 }}><i className="bi bi-hourglass-split me-1"></i>{t('scan.statusPartial')}</span>
                                                : <span className="badge bg-secondary" style={{ fontSize: 10 }}>{t('scan.statusWaiting')}</span>
                                            }
                                        </td>

                                        {/* Actions */}
                                        <td className="pe-3 text-end">
                                            <div className="d-flex gap-1 justify-content-end">
                                                {d.deja_recu > 0 && !d._excel_only && (
                                                    <button className="btn btn-sm btn-outline-secondary"
                                                            title="Voir QR" onClick={() => setQrDetail(d)}>
                                                        <i className="bi bi-qr-code"></i>
                                                    </button>
                                                )}
                                                {/* Clôturer cet article (surplus ou en moins) */}
                                                {!locked && d.deja_recu > 0 && (
                                                    <button
                                                        className="btn btn-sm btn-outline-warning"
                                                        title="Clôturer cet article tel quel"
                                                        onClick={() => cloturerArticle(d)}>
                                                        <i className="bi bi-lock me-1"></i>{t('scan.closeArticleBtn')}
                                                    </button>
                                                )}
                                                {!locked && (
                                                    <button
                                                        className={`btn btn-sm ${partiel ? 'btn-outline-primary' : 'btn-primary'}`}
                                                        onClick={() => openModal(d)}>
                                                        {partiel
                                                            ? <><i className="bi bi-plus-circle me-1"></i>{t('scan.completeBtn')}</>
                                                            : <><i className="bi bi-check2 me-1"></i>{t('scan.receiveBtn')}</>
                                                        }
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

                {/* ── Bouton clôture globale en bas du tableau ── */}
                <div className="px-3 py-3" style={{ borderTop: '2px solid #e8ecf0', background: '#f8fafc' }}>
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                        {isTermine ? (
                            <span className="badge px-3 py-2"
                                  style={{ background: '#dcfce7', color: '#15803d', fontSize: 13, border: '1px solid #86efac' }}>
                                <i className="bi bi-lock-fill me-2"></i>{t('scan.receptionClosedBar')}
                            </span>
                        ) : (
                            <>
                                <span className="text-muted" style={{ fontSize: 12 }}>
                                    <i className="bi bi-info-circle me-1"></i>
                                    {t('scan.closeHint')}
                                </span>
                                <button onClick={validerReception} disabled={saving}
                                        className="btn btn-danger fw-semibold"
                                        style={{ borderRadius: 10, padding: '8px 24px' }}>
                                    {saving
                                        ? <><span className="spinner-border spinner-border-sm me-2" />{t('scan.savingBtn')}</>
                                        : <><i className="bi bi-lock-fill me-2"></i>{t('scan.closeReceptionBtn')}</>
                                    }
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Tableau palettes enregistrées ── */}
            {(reception.details || []).length > 0 && (
                <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                    <div className="px-3 pt-3 pb-2 d-flex justify-content-between align-items-center"
                         style={{ borderBottom: '1px solid #f0f0f0', background: '#f0fdf4' }}>
                        <h6 className="mb-0 fw-bold" style={{ color: '#15803d' }}>
                            <i className="bi bi-boxes me-2"></i>{t('scan.recordedPalettes')}
                        </h6>
                        <span className="badge" style={{ background: '#16a34a', fontSize: 12 }}>
                            {t('scan.paletteCount', { count: reception.details.length })}
                        </span>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table className="table table-sm mb-0 align-middle" style={{ fontSize: 12 }}>
                            <thead style={{ background: '#f8fafc' }}>
                                <tr>
                                    <th className="ps-3 py-2 text-center text-muted fw-semibold" style={{ width: 46 }}>#</th>
                                    <th className="py-2 text-muted fw-semibold" style={{ width: 110 }}>{t('scan.colArticleCode')}</th>
                                    <th className="py-2 text-muted fw-semibold">{t('scan.colDesignation')}</th>
                                    <th className="py-2 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('scan.colEntryDate')}</th>
                                    <th className="py-2 text-muted fw-semibold text-center" style={{ width: 60 }}>{t('scan.colQty')}</th>
                                    <th className="pe-3 py-2 text-muted fw-semibold text-center" style={{ width: 90 }}>QR</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reception.details.map((d, i) => (
                                    <tr key={d.id_detail_reception || i}>
                                        <td className="ps-3 text-center">
                                            <span className="badge" style={{ background: '#003087', fontSize: 10, minWidth: 24 }}>
                                                {i + 1}
                                            </span>
                                        </td>
                                        <td>
                                            <code style={{ fontSize: 10, color: '#475569' }}>
                                                {d.item_code || (d.id_article ? `ART-${d.id_article}` : '—')}
                                            </code>
                                        </td>
                                        <td className="fw-semibold" style={{ color: '#1e293b', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {d.designation}
                                        </td>
                                        <td className="text-center text-muted" style={{ fontSize: 11 }}>{d.date_entree || '—'}</td>
                                        <td className="text-center fw-bold text-success">{d.quantite_recue}</td>
                                        <td className="pe-3 text-center">
                                            {d.code_qr ? (
                                                <div style={{ display: 'inline-block', background: '#fff', padding: 2, borderRadius: 3, border: '1px solid #e2e8f0' }}>
                                                    <QRCode value={d.code_qr} size={36} level="M" />
                                                </div>
                                            ) : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── Scanner ── */}
            {!isTermine && (
                <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 12 }}>
                    <div className="card-body p-3">
                        <button className="btn btn-sm btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-2"
                                onClick={() => setShowScanner(s => !s)}>
                            <i className={`bi ${showScanner ? 'bi-chevron-up' : 'bi-upc-scan'}`}></i>
                            {showScanner ? t('scan.hideScan') : t('scan.showScan')}
                        </button>
                        {showScanner && (
                            <>
                                <div id="reader" className="mt-3" style={{ borderRadius: 8, overflow: 'hidden' }}></div>
                                <div className="input-group mt-2">
                                    <input type="text" value={codeManuel}
                                           onChange={e => setCodeManuel(e.target.value)}
                                           onKeyDown={e => e.key === 'Enter' && handleScan()}
                                           className="form-control form-control-sm"
                                           placeholder={t('scan.manualPlaceholder')} />
                                    <button className="btn btn-outline-primary btn-sm" onClick={() => handleScan()}>
                                        <i className="bi bi-search"></i>
                                    </button>
                                </div>
                                {scanError && (
                                    <div className="alert alert-warning p-2 mt-2 mb-0" style={{ borderRadius: 8, fontSize: 12 }}>
                                        <i className="bi bi-exclamation-triangle me-1"></i>{scanError}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            <div className="mb-4">
                <Link to={returnTo} className="btn btn-outline-secondary btn-sm">
                    <i className="bi bi-arrow-left me-1"></i>{t('common.back')}
                </Link>
            </div>

            {/* ══════════════════════════════════════════════════════
                MODAL — Confirmation réception article
                (style identique à ModalRegulation)
            ══════════════════════════════════════════════════════ */}
            {selectedArticle && (
                <>
                    <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}
                         onClick={closeModal}></div>
                    <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                        <div className="modal-dialog modal-lg modal-dialog-centered">
                            <div className="modal-content" style={{ borderRadius: 12 }}>

                                {/* Header */}
                                <div className="modal-header" style={{ background: '#003087', color: 'white', borderRadius: '12px 12px 0 0' }}>
                                    <h5 className="modal-title" style={{ fontSize: 15 }}>
                                        <i className="bi bi-box-seam me-2"></i>
                                        {isPartiel ? t('scan.modalTitleComplete') : t('scan.modalTitleReceive')} — {selectedArticle.designation}
                                    </h5>
                                    <button type="button" className="btn-close btn-close-white"
                                            onClick={closeModal} disabled={submitting}></button>
                                </div>

                                {/* Body */}
                                <div className="modal-body p-4">

                                    {/* Résumé article */}
                                    <div className="alert alert-light p-3 mb-3" style={{ borderRadius: 10 }}>
                                        <div className="row g-3">
                                            <div className="col-sm-4">
                                                <div style={{ fontSize: 11, color: '#888' }}>{t('reception.fileNumber')}</div>
                                                <div style={{ fontWeight: 700, color: '#15803d' }}>{reception.num_dossier || '—'}</div>
                                            </div>
                                            <div className="col-sm-4 text-center">
                                                <div style={{ fontSize: 11, color: '#888' }}>
                                                    {isPartiel ? t('scan.qtyRemaining') : t('scan.qtyExpected')}
                                                </div>
                                                <div style={{ fontWeight: 700, fontSize: 22, color: isPartiel ? '#c2410c' : '#1d4ed8' }}>
                                                    {qteRef}
                                                    {selectedArticle.unite && <span style={{ fontSize: 13, fontWeight: 400, marginLeft: 4 }}>{selectedArticle.unite}</span>}
                                                </div>
                                            </div>
                                            {isPartiel && (
                                                <div className="col-sm-4 text-end">
                                                    <div style={{ fontSize: 11, color: '#888' }}>{t('scan.alreadyReceived')}</div>
                                                    <div style={{ fontWeight: 700, fontSize: 18, color: '#16a34a' }}>
                                                        {selectedArticle.deja_recu}
                                                        {selectedArticle.unite && <span style={{ fontSize: 12, fontWeight: 400, marginLeft: 4 }}>{selectedArticle.unite}</span>}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <form id="modal-scan-form" onSubmit={handleSubmit}>
                                        {/* Date d'entrée */}
                                        <div className="mb-3 p-2 rounded" style={{ background: '#fffbeb', border: '1px solid #fde68a' }}>
                                            <label className="form-label fw-bold d-flex align-items-center gap-1 mb-1"
                                                   style={{ fontSize: 12, color: '#92400e' }}>
                                                <i className="bi bi-calendar-event"></i>
                                                {t('scan.entryDateLabel')} <span className="text-danger ms-1">*</span>
                                            </label>
                                            <input type="date"
                                                   value={scanForm.date_entree}
                                                   onChange={e => setScanForm({ ...scanForm, date_entree: e.target.value })}
                                                   className="form-control"
                                                   style={{ fontWeight: 600, fontSize: 14, color: '#92400e', background: '#fff', border: '2px solid #f59e0b' }}
                                                   required />
                                            <div style={{ fontSize: 11, color: '#b45309', marginTop: 3 }}>
                                                <i className="bi bi-info-circle me-1"></i>
                                                {t('scan.entryDateHint')}
                                            </div>
                                        </div>

                                        {/* Palettes */}
                                        <div className="row g-3 mb-3">
                                            <div className="col-6">
                                                <label className="form-label fw-bold" style={{ fontSize: 12, color: '#003087' }}>
                                                    {t('scan.nbPalettes')} <span className="text-danger">*</span>
                                                </label>
                                                <input type="number" min="1"
                                                       value={scanForm.nombre_palettes}
                                                       onChange={e => setScanForm({ ...scanForm, nombre_palettes: e.target.value })}
                                                       className="form-control form-control-lg"
                                                       style={{ fontWeight: 700, textAlign: 'center' }}
                                                       autoFocus required />
                                            </div>
                                            <div className="col-6">
                                                <label className="form-label fw-bold" style={{ fontSize: 12, color: '#003087' }}>
                                                    {t('scan.qtyPerPalette')} <span className="text-danger">*</span>
                                                </label>
                                                <input type="number" min="1"
                                                       value={scanForm.qte_par_palette}
                                                       onChange={e => setScanForm({ ...scanForm, qte_par_palette: e.target.value })}
                                                       className="form-control form-control-lg"
                                                       style={{ fontWeight: 700, textAlign: 'center', border: '2px solid #003087' }}
                                                       required />
                                            </div>
                                        </div>

                                        {/* Total + écart */}
                                        {parseInt(scanForm.nombre_palettes) > 0 && parseInt(scanForm.qte_par_palette) > 0 && (
                                            <div className="mb-3 px-3 py-2 rounded d-flex align-items-center justify-content-between" style={{
                                                background: ecartModal > 0 ? '#fff7ed' : '#f0fdf4',
                                                border: `1px solid ${ecartModal > 0 ? '#fed7aa' : '#86efac'}`
                                            }}>
                                                <span style={{ fontSize: 13, color: '#475569' }}>
                                                    <i className="bi bi-calculator me-1"></i>{t('scan.totalReceived')}
                                                </span>
                                                <div className="text-end">
                                                    <span style={{ fontSize: 22, fontWeight: 800, color: ecartModal > 0 ? '#c2410c' : '#15803d' }}>
                                                        {totalRecuModal}
                                                        {selectedArticle.unite && <span style={{ fontSize: 13, fontWeight: 400, marginLeft: 4 }}>{selectedArticle.unite}</span>}
                                                    </span>
                                                    {ecartModal !== 0 && (
                                                        <div style={{ fontSize: 11, color: ecartModal > 0 ? '#c2410c' : '#dc2626' }}>
                                                            {ecartModal > 0
                                                                ? <><i className="bi bi-exclamation-triangle me-1"></i>{t('scan.surplusLabel', { value: ecartModal })}</>
                                                                : <><i className="bi bi-arrow-down me-1"></i>{t('scan.missingLabel', { value: ecartModal })}</>
                                                            }
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </form>
                                </div>

                                {/* Footer */}
                                <div className="modal-footer d-flex justify-content-between">
                                    <button type="button" className="btn btn-outline-secondary"
                                            onClick={closeModal} disabled={submitting}>
                                        {t('common.cancel')}
                                    </button>
                                    <div className="d-flex gap-2">
                                        {/* Clôturer cet article si écart */}
                                        {isPartiel && (
                                            <button type="button"
                                                    className="btn btn-warning fw-semibold"
                                                    onClick={() => cloturerArticle(selectedArticle)}
                                                    disabled={submitting}
                                                    title="Accepter la quantité reçue telle quelle et clôturer cet article">
                                                <i className="bi bi-lock me-1"></i>
                                                {t('scan.closeArticleWithCount', { count: selectedArticle.deja_recu })}
                                            </button>
                                        )}
                                        <button type="submit" form="modal-scan-form"
                                                className="btn btn-success fw-semibold"
                                                disabled={submitting}>
                                            {submitting
                                                ? <><span className="spinner-border spinner-border-sm me-2" />{t('scan.savingPalette')}</>
                                                : <><i className="bi bi-plus-circle me-2"></i>
                                                    {t('scan.savePalette', { count: parseInt(scanForm.nombre_palettes) })}
                                                  </>
                                            }
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ── Modal QR article ── */}
            {qrDetail && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 380 }}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                                    <i className="bi bi-qr-code me-2"></i>{t('scan.qrTitle', { name: qrDetail.designation })}
                                </h6>
                                <button className="btn-close" onClick={() => setQrDetail(null)}></button>
                            </div>
                            <div className="modal-body text-center" id="qr-print-zone">
                                <div style={{ border: '2px solid #003087', borderRadius: 12, padding: 16, background: '#fff' }}>
                                    <div className="fw-bold mb-1" style={{ color: '#003087', fontSize: 12 }}>
                                        GEODIS · {t('scan.receptionLabel', { id })}
                                    </div>
                                    <hr style={{ margin: '8px 0', borderColor: '#003087' }} />
                                    <div className="d-flex gap-3 align-items-start mb-2">
                                        <div style={{ flexShrink: 0 }}>
                                            <QRCode value={buildQrData(qrDetail)} size={120} level="M" />
                                        </div>
                                        <table style={{ width: '100%', fontSize: 12, textAlign: 'left', borderCollapse: 'collapse' }}>
                                            <tbody>
                                                <tr><td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('scan.qrArticleLabel')}</td>
                                                    <td style={{ fontWeight: 700, paddingBottom: 4 }}>{qrDetail.designation}</td></tr>
                                                <tr><td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('scan.qrClientLabel')}</td>
                                                    <td style={{ fontWeight: 600, paddingBottom: 4 }}>{reception.client_nom}</td></tr>
                                                <tr><td style={{ color: '#666', paddingRight: 6, paddingBottom: 4 }}>{t('scan.qrQtyLabel')}</td>
                                                    <td style={{ fontWeight: 700, color: '#16a34a', paddingBottom: 4 }}>{qrDetail.deja_recu} {qrDetail.unite}</td></tr>
                                            </tbody>
                                        </table>
                                    </div>
                                    <hr style={{ margin: '8px 0', borderStyle: 'dashed', borderColor: '#ccc' }} />
                                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                                        <Barcode
                                            value={qrDetail.code_barre || `REC-${id}-${qrDetail.id_detail_attendu || 0}`}
                                            format="CODE128" width={1.4} height={45} fontSize={11} margin={0} displayValue={true}
                                        />
                                    </div>
                                    <div style={{ marginTop: 6, fontSize: 10, color: '#999' }}>
                                        {t('scan.receptionTitle', { id })} · {reception.num_dossier || ''}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm" onClick={() => setQrDetail(null)}>{t('common.close')}</button>
                                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                                    <i className="bi bi-printer me-1"></i>{t('common.print')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
