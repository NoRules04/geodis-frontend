import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-qr-code';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';
import { useFlash } from '../../context/FlashContext';
import api from '../../services/api';

const STEP_LABELS_KEYS = ['transfert.step1', 'transfert.step2', 'transfert.step3'];

export default function TransfertListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: palettes, total, page, pages, perPage,
        search, loading,
        setPage, setPerPage, setSearch, refresh
    } = usePagination('/api/palettes_placees');

    // ── Modales table ──
    const [qrPalette,   setQrPalette]   = useState(null);

    // ── Traçabilité ──
    const [mouvPalette, setMouvPalette] = useState(null);
    const [mouvData,    setMouvData]    = useState([]);
    const [mouvLoading, setMouvLoading] = useState(false);

    // ── Frame transfert guidé (3 étapes) ──
    const [frameOpen,        setFrameOpen]        = useState(false);
    const [transferPalette,  setTransferPalette]  = useState(null);
    const [scanStep,         setScanStep]         = useState(1);
    const [scanFoundPalette, setScanFoundPalette] = useState(null);
    const [scanConfirmed,    setScanConfirmed]    = useState(false);
    const [scanDestInfo,     setScanDestInfo]     = useState(null);
    const [scanError,        setScanError]        = useState(null);
    const [scanLoading,      setScanLoading]      = useState(false);
    const [wrongPalette,     setWrongPalette]     = useState(false);
    const [scanTransferLoading, setScanTransferLoading] = useState(false);

    // ── Signaler un problème ──
    const [signalerOpen,    setSignalerOpen]    = useState(false);
    const [signalerStep,    setSignalerStep]    = useState('scan');
    const [signalerPalette, setSignalerPalette] = useState(null);
    const [signalerMouvs,   setSignalerMouvs]  = useState([]);
    const [signalerLoading, setSignalerLoading] = useState(false);

    // ── Lookup emplacement (en bas) ──
    const [lookupCode,     setLookupCode]     = useState('');
    const [lookupResult,   setLookupResult]   = useState(null);
    const [lookupError,    setLookupError]    = useState(null);
    const [lookupLoading,  setLookupLoading]  = useState(false);
    const [lookupScanOpen, setLookupScanOpen] = useState(false);

    const transferFrame = useRef(null);
    const scannerRef    = useRef(null);
    const signalerRef   = useRef(null);
    const lookupScanRef = useRef(null);
    const scanStepRef   = useRef(1);

    useEffect(() => { scanStepRef.current = scanStep; }, [scanStep]);

    // ── Scanner frame transfert ──
    useEffect(() => {
        if (!frameOpen || signalerOpen) { stopMainScanner(); return; }
        const tid = setTimeout(() => {
            if (!window.Html5QrcodeScanner) {
                const s = document.createElement('script');
                s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
                s.onload = initMainScanner;
                document.body.appendChild(s);
            } else {
                initMainScanner();
            }
        }, 150);
        return () => { clearTimeout(tid); stopMainScanner(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [frameOpen, signalerOpen]);

    const stopMainScanner = () => {
        if (scannerRef.current) {
            try { scannerRef.current.clear(); } catch (_) {}
            scannerRef.current = null;
        }
    };

    const initMainScanner = () => {
        if (!window.Html5QrcodeScanner || scannerRef.current) return;
        try {
            scannerRef.current = new window.Html5QrcodeScanner(
                'transfert-scan-main',
                { fps: 10, qrbox: { width: 220, height: 220 } }
            );
            scannerRef.current.render(decoded => handleMainScan(decoded), () => {});
        } catch (_) {}
    };

    const handleMainScan = async (code) => {
        const val = (code || '').trim();
        if (!val || scanLoading) return;
        setScanError(null);
        const step = scanStepRef.current;

        if (step === 1) {
            setScanLoading(true);
            try {
                const r = await api.get('/api/emplacement/palette', { params: { code: val } });
                setScanFoundPalette(r.data);
                setScanStep(2);
                scanStepRef.current = 2;
            } catch (err) {
                setScanError(err.response?.data?.error || `Emplacement "${val}" introuvable ou vide`);
            } finally {
                setScanLoading(false);
            }
        } else if (step === 2) {
            if (val === scanFoundPalette?.code_qr) {
                setScanConfirmed(true);
                setWrongPalette(false);
                setScanStep(3);
                scanStepRef.current = 3;
            } else {
                setScanError('Ce QR ne correspond pas à la palette attendue à cet emplacement.');
                setWrongPalette(true);
            }
        } else if (step === 3) {
            setScanLoading(true);
            try {
                const r = await api.get('/api/emplacements/by_code', { params: { code: val } });
                if (r.data.statut === 'occupe') {
                    setScanError(`Emplacement "${val}" déjà occupé — choisissez un emplacement libre.`);
                } else {
                    setScanDestInfo(r.data);
                    setScanError(null);
                }
            } catch (err) {
                setScanError(err.response?.data?.error || `Emplacement "${val}" introuvable`);
            } finally {
                setScanLoading(false);
            }
        }
    };

    const confirmerTransfertScan = async () => {
        if (!scanFoundPalette || !scanDestInfo) return;
        setScanTransferLoading(true);
        try {
            const r = await api.put(
                `/api/detail_reception/${scanFoundPalette.id_detail_reception}/transfert`,
                { code_destination: scanDestInfo.code }
            );
            flash('success', `Transfert : ${r.data.ancien_emplacement} → ${r.data.nouvel_emplacement}`);
            refresh();
            closeFrame();
        } catch (err) {
            setScanError(err.response?.data?.error || 'Erreur lors du transfert');
        } finally {
            setScanTransferLoading(false);
        }
    };

    const resetScan = () => {
        setScanStep(1);
        scanStepRef.current = 1;
        setScanFoundPalette(null);
        setScanConfirmed(false);
        setScanDestInfo(null);
        setScanError(null);
        setWrongPalette(false);
        setTransferPalette(null);
    };

    const closeFrame = () => {
        setFrameOpen(false);
        resetScan();
    };

    const openFrameFromRow = (p) => {
        setTransferPalette(p);
        setScanFoundPalette({
            id_detail_reception: p.id_detail_reception,
            code_qr:             p.code_qr,
            designation:         p.designation,
            unite:               p.unite,
            quantite_recue:      p.quantite_recue,
            rec_num:             p.rec_num,
            client_nom:          p.client_nom,
            emplacement_code:    p.emplacement_code,
            emplacement_zone:    p.emplacement_zone,
        });
        setScanStep(2);
        scanStepRef.current = 2;
        setScanConfirmed(false);
        setScanDestInfo(null);
        setScanError(null);
        setWrongPalette(false);
        setFrameOpen(true);
        setTimeout(() => transferFrame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    };

    const openFrameStandalone = () => {
        resetScan();
        setFrameOpen(true);
        setTimeout(() => transferFrame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    };

    // ── Scanner signaler ──
    useEffect(() => {
        if (!signalerOpen || signalerStep !== 'scan') { stopSignalerScanner(); return; }
        const tid = setTimeout(() => {
            if (!window.Html5QrcodeScanner) {
                const s = document.createElement('script');
                s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
                s.onload = initSignalerScanner;
                document.body.appendChild(s);
            } else {
                initSignalerScanner();
            }
        }, 150);
        return () => { clearTimeout(tid); stopSignalerScanner(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signalerOpen, signalerStep]);

    const stopSignalerScanner = () => {
        if (signalerRef.current) {
            try { signalerRef.current.clear(); } catch (_) {}
            signalerRef.current = null;
        }
    };

    const initSignalerScanner = () => {
        if (!window.Html5QrcodeScanner || signalerRef.current) return;
        try {
            signalerRef.current = new window.Html5QrcodeScanner(
                'signaler-qr-reader',
                { fps: 10, qrbox: { width: 200, height: 200 } }
            );
            signalerRef.current.render(decoded => handleSignalerScan(decoded), () => {});
        } catch (_) {}
    };

    const handleSignalerScan = async (qr) => {
        const val = (qr || '').trim();
        if (!val || signalerLoading) return;
        setSignalerLoading(true);
        try {
            const [mouvRes, palRes] = await Promise.allSettled([
                api.get('/api/palette/mouvements', { params: { qr: val } }),
                api.get('/api/palette/by_qr',      { params: { qr: val } }),
            ]);
            setSignalerMouvs(mouvRes.status === 'fulfilled' ? mouvRes.value.data : []);
            setSignalerPalette(palRes.status === 'fulfilled' ? palRes.value.data : null);
            setSignalerStep('result');
        } finally {
            setSignalerLoading(false);
        }
    };

    const closeSignaler = () => {
        setSignalerOpen(false);
        setSignalerStep('scan');
        setSignalerPalette(null);
        setSignalerMouvs([]);
    };

    // ── Scanner lookup emplacement ──
    useEffect(() => {
        if (!lookupScanOpen || frameOpen) { stopLookupScanner(); return; }
        const tid = setTimeout(() => {
            if (!window.Html5QrcodeScanner) {
                const s = document.createElement('script');
                s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
                s.onload = initLookupScanner;
                document.body.appendChild(s);
            } else {
                initLookupScanner();
            }
        }, 150);
        return () => { clearTimeout(tid); stopLookupScanner(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lookupScanOpen, frameOpen]);

    const stopLookupScanner = () => {
        if (lookupScanRef.current) {
            try { lookupScanRef.current.clear(); } catch (_) {}
            lookupScanRef.current = null;
        }
    };

    const initLookupScanner = () => {
        if (!window.Html5QrcodeScanner || lookupScanRef.current) return;
        try {
            lookupScanRef.current = new window.Html5QrcodeScanner(
                'lookup-qr-reader',
                { fps: 10, qrbox: { width: 200, height: 200 } }
            );
            lookupScanRef.current.render(decoded => {
                const val = (decoded || '').trim();
                if (val) {
                    setLookupCode(val);
                    setLookupScanOpen(false);
                    handleLookup(val);
                }
            }, () => {});
        } catch (_) {}
    };

    const handleLookup = async (code) => {
        const val = (code || '').trim();
        if (!val) return;
        setLookupResult(null);
        setLookupError(null);
        setLookupLoading(true);
        try {
            const r = await api.get('/api/emplacement/palette', { params: { code: val } });
            setLookupResult(r.data);
        } catch (err) {
            setLookupError(err.response?.data?.error || `Emplacement "${val}" introuvable ou vide`);
        } finally {
            setLookupLoading(false);
        }
    };

    const openFrameFromLookup = (result) => {
        setScanFoundPalette(result);
        setScanStep(2);
        scanStepRef.current = 2;
        setScanConfirmed(false);
        setScanDestInfo(null);
        setScanError(null);
        setWrongPalette(false);
        setTransferPalette(null);
        setFrameOpen(true);
        setTimeout(() => transferFrame.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    };

    // ── Traçabilité ──
    const openMouv = async (p) => {
        setMouvPalette(p);
        setMouvData([]);
        setMouvLoading(true);
        try {
            const r = await api.get('/api/palette/mouvements', { params: { qr: p.code_qr } });
            setMouvData(r.data);
        } catch (_) {
            setMouvData([]);
        } finally {
            setMouvLoading(false);
        }
    };

    // ── Helper UI ──
    const MouvTable = ({ data }) => data.map((m, i) => {
        const isEntree    = m.type_mouvement === 'entree';
        const isTransfert = (m.motif || '').startsWith('Transfert');
        const color = isEntree ? '#16a34a' : isTransfert ? '#f59e0b' : '#dc2626';
        const bg    = isEntree ? '#dcfce7' : isTransfert ? '#fef9c3' : '#fee2e2';
        return (
            <tr key={m.id_mouvement} style={{ borderLeft: `3px solid ${color}` }}>
                <td className="ps-3 text-muted" style={{ fontSize: 11 }}>{data.length - i}</td>
                <td style={{ fontSize: 12, color: '#475569' }}>{m.date_mouvement || '—'}</td>
                <td className="text-center">
                    <span className="badge px-2 py-1" style={{ background: bg, color, fontSize: 11 }}>
                        {isEntree
                            ? <><i className="bi bi-arrow-down-circle me-1"></i>{t('transfert.entry')}</>
                            : isTransfert
                                ? <><i className="bi bi-arrow-left-right me-1"></i>{t('transfert.transfer')}</>
                                : <><i className="bi bi-arrow-up-circle me-1"></i>{t('transfert.exit2')}</>}
                    </span>
                </td>
                <td className="text-center fw-bold" style={{ color, fontSize: 14 }}>
                    {isEntree ? '+' : '-'}{Math.abs(m.quantite)}
                </td>
                <td className="text-center text-muted">{m.stock_avant ?? '—'}</td>
                <td className="text-center fw-semibold" style={{ color: '#003087' }}>{m.stock_apres ?? '—'}</td>
                <td><span className="badge" style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>{m.motif || '—'}</span></td>
                <td className="pe-3" style={{ fontSize: 12 }}>
                    <i className="bi bi-person me-1 text-muted"></i>{m.utilisateur || '—'}
                </td>
            </tr>
        );
    });

    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-geo-alt me-2"></i>{t('transfert.title')}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {t('transfert.subtitle')}
                    </span>
                </div>
                <div className="d-flex gap-2 align-items-center">
                    <button className="btn btn-success btn-sm fw-semibold"
                            style={{ borderRadius: 8 }}
                            onClick={openFrameStandalone}>
                        <i className="bi bi-upc-scan me-1"></i>{t('transfert.scanBtn')}
                    </button>
                    <div className="card px-4 py-2 border-0 shadow-sm"
                         style={{ borderRadius: 10, borderLeft: '3px solid #15803d' }}>
                        <div className="text-muted" style={{ fontSize: 12 }}>{t('common.total')}</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#15803d' }}>{total}</div>
                    </div>
                </div>
            </div>

            {/* ── Recherche ── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="input-group">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={e => setSearch(e.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('common.search')} />
                    {search && (
                        <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>
                            <i className="bi bi-x"></i>
                        </button>
                    )}
                </div>
            </div>

            {/* ── Tableau ── */}
            {loading ? <Spinner /> : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                        <div className="card-body p-0" style={{ overflowX: 'auto' }}>
                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f0fdf4', borderBottom: '2px solid #bbf7d0' }}>
                                    <tr>
                                        <th className="ps-3 py-3 text-muted fw-semibold" style={{ width: 110 }}>{t('transfert.receptionNum')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('transfert.article')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('transfert.client')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.qty')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.exit')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.remaining')}</th>
                                        <th className="pe-3 py-3 text-end text-muted fw-semibold" style={{ width: 160 }}>{t('transfert.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {palettes.length === 0 ? (
                                        <tr>
                                            <td colSpan="7" className="text-center text-muted py-5">
                                                <i className="bi bi-geo-alt" style={{ fontSize: '3rem', display: 'block', opacity: 0.2 }}></i>
                                                <p className="mt-2">{t('common.noItems')}</p>
                                            </td>
                                        </tr>
                                    ) : palettes.map(p => {
                                        const isSelected = frameOpen && transferPalette?.id_detail_reception === p.id_detail_reception;
                                        return (
                                            <tr key={p.id_detail_reception}
                                                style={{
                                                    borderLeft: `3px solid ${isSelected ? '#f59e0b' : '#15803d'}`,
                                                    background: isSelected ? '#fffbeb' : undefined,
                                                }}>
                                                <td className="ps-3">
                                                    <span className="badge px-2 py-1"
                                                          style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                        {p.rec_num}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="fw-semibold">{p.designation}</div>
                                                    {p.emplacement_code && (
                                                        <div style={{ fontSize: 11 }}>
                                                            <i className="bi bi-geo-alt-fill text-success me-1"></i>
                                                            <code style={{ fontSize: 11, color: '#15803d' }}>{p.emplacement_code}</code>
                                                            {p.emplacement_zone && (
                                                                <span className="text-muted ms-1">({p.emplacement_zone})</span>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="text-muted" style={{ fontSize: 12 }}>{p.client_nom || '—'}</td>
                                                <td className="text-center fw-bold" style={{ color: '#15803d' }}>
                                                    {p.quantite_recue}
                                                    {p.unite && <span className="text-muted ms-1" style={{ fontSize: 10 }}>{p.unite}</span>}
                                                </td>
                                                <td className="text-center fw-bold" style={{ color: p.qte_sortie > 0 ? '#dc2626' : '#94a3b8' }}>
                                                    {p.qte_sortie > 0 ? `-${p.qte_sortie}` : '—'}
                                                    {p.qte_sortie > 0 && p.unite && <span className="text-muted ms-1" style={{ fontSize: 10 }}>{p.unite}</span>}
                                                </td>
                                                <td className="text-center fw-bold" style={{ color: '#15803d' }}>
                                                    {p.stock_actuel}
                                                    {p.unite && <span className="text-muted ms-1" style={{ fontSize: 10 }}>{p.unite}</span>}
                                                </td>
                                                <td className="pe-3 text-end">
                                                    <div className="d-flex gap-1 justify-content-end">
                                                        <button className="btn btn-sm btn-outline-warning" title="Transférer"
                                                                onClick={() => isSelected ? closeFrame() : openFrameFromRow(p)}>
                                                            <i className="bi bi-arrow-left-right"></i>
                                                        </button>
                                                        <button className="btn btn-sm btn-outline-secondary" title="Traçabilité"
                                                                onClick={() => openMouv(p)}>
                                                            <i className="bi bi-clock-history"></i>
                                                        </button>
                                                        {p.code_qr && (
                                                            <button className="btn btn-sm btn-outline-dark" title="QR palette"
                                                                    onClick={() => setQrPalette(p)}>
                                                                <i className="bi bi-qr-code"></i>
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

            {/* ── Frame Transfert guidé (scan 3 étapes) ── */}
            {frameOpen && (
                <div ref={transferFrame} className="card border-0 shadow mb-4 mt-2"
                     style={{ borderRadius: 14, overflow: 'hidden', border: '2px solid #0f5132' }}>
                    <div className="px-4 py-3 d-flex align-items-center justify-content-between"
                         style={{ background: '#0f5132' }}>
                        <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>
                            <i className="bi bi-upc-scan me-2"></i>
                            {transferPalette
                                ? `${t('transfert.frameTitle')} — ${transferPalette.designation}`
                                : t('transfert.frameTitle')}
                        </span>
                        <button className="btn btn-sm"
                                style={{ color: '#fff', background: 'rgba(0,0,0,0.15)', border: 'none' }}
                                onClick={closeFrame}>
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>
                    <div className="p-4" style={{ background: '#f0fdf4' }}>

                        {/* Barre progression */}
                        <div className="d-flex align-items-center gap-1 mb-4">
                            {STEP_LABELS_KEYS.map((key, i) => {
                                const n = i + 1;
                                return (
                                <div key={n} className="d-flex align-items-center gap-2" style={{ flex: 1 }}>
                                    {i > 0 && (
                                        <div style={{ flex: 1, height: 2, background: scanStep > n ? '#0f5132' : '#e2e8f0' }}></div>
                                    )}
                                    <div style={{
                                        width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontWeight: 700, fontSize: 13,
                                        background: scanStep > n ? '#16a34a' : scanStep === n ? '#0f5132' : '#e2e8f0',
                                        color: scanStep >= n ? '#fff' : '#94a3b8',
                                    }}>
                                        {scanStep > n
                                            ? <i className="bi bi-check-lg" style={{ fontSize: 12 }}></i>
                                            : n}
                                    </div>
                                    <span style={{
                                        fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap',
                                        color: scanStep === n ? '#0f5132' : '#94a3b8'
                                    }}>
                                        {t(key)}
                                    </span>
                                </div>
                                );
                            })}
                        </div>

                        <div className="row g-4">
                            {/* Caméra */}
                            <div className="col-md-6">
                                <div className="text-center mb-2">
                                    <span className="badge px-3 py-2" style={{
                                        background: scanStep === 1 ? '#0f5132' : scanStep === 2 ? '#1d4ed8' : '#f59e0b',
                                        fontSize: 12
                                    }}>
                                        <i className={`bi ${
                                            scanStep === 1 ? 'bi-geo-alt' :
                                            scanStep === 2 ? 'bi-qr-code-scan' : 'bi-geo-alt-fill'
                                        } me-1`}></i>
                                        {scanStep === 1 && t('transfert.step1Hint')}
                                        {scanStep === 2 && t('transfert.step2Hint')}
                                        {scanStep === 3 && t('transfert.step3Hint')}
                                    </span>
                                </div>
                                <div id="transfert-scan-main" style={{ borderRadius: 10, overflow: 'hidden' }}></div>
                                {scanLoading && (
                                    <div className="text-center mt-2">
                                        <span className="spinner-border spinner-border-sm me-2 text-primary"></span>
                                        <span className="text-muted" style={{ fontSize: 12 }}>{t('common.search')}...</span>
                                    </div>
                                )}
                            </div>

                            {/* Résultats */}
                            <div className="col-md-6 d-flex flex-column gap-3">

                                {!scanFoundPalette && !scanError && (
                                    <div className="text-center text-muted py-4" style={{ fontSize: 13 }}>
                                        <i className="bi bi-geo-alt"
                                           style={{ fontSize: '3rem', display: 'block', marginBottom: 8, opacity: 0.25 }}></i>
                                        {t('transfert.lookupHint')}
                                    </div>
                                )}

                                {scanError && (
                                    <div className="alert alert-danger py-3 mb-0" style={{ fontSize: 13 }}>
                                        <i className="bi bi-exclamation-circle me-2"></i>{scanError}
                                        {wrongPalette && (
                                            <div className="mt-2">
                                                <button className="btn btn-sm btn-danger fw-semibold"
                                                        onClick={() => { setSignalerOpen(true); setSignalerStep('scan'); }}>
                                                    <i className="bi bi-exclamation-triangle-fill me-1"></i>
                                                    Signaler un problème
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {scanFoundPalette && (
                                    <div className="card border-0 p-3"
                                         style={{ borderRadius: 12, background: '#fff', border: '1px solid #c7d7fe' }}>
                                        <div style={{ fontSize: 11, color: '#0f5132', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
                                            <i className="bi bi-geo-alt-fill me-1"></i>{t('transfert.sourceEmplacement')}
                                        </div>
                                        <div style={{ fontSize: 22, fontWeight: 900, color: '#0f5132', fontFamily: 'monospace' }}>
                                            {scanFoundPalette.emplacement_code}
                                        </div>
                                        <hr style={{ margin: '8px 0' }} />
                                        <div style={{ fontSize: 11, color: '#003087', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
                                            <i className="bi bi-box-seam me-1"></i>{t('placement.palette')}
                                        </div>
                                        <div className="fw-bold" style={{ color: '#003087', fontSize: 14 }}>
                                            {scanFoundPalette.designation}
                                        </div>
                                        <div className="d-flex gap-2 mt-1 flex-wrap" style={{ fontSize: 12, color: '#64748b' }}>
                                            <span><i className="bi bi-boxes me-1"></i>{scanFoundPalette.quantite_recue} {scanFoundPalette.unite}</span>
                                            <span><i className="bi bi-receipt me-1"></i>{scanFoundPalette.rec_num}</span>
                                        </div>
                                        {scanStep === 2 && !scanConfirmed && (
                                            <div className="alert alert-warning py-2 mb-0 mt-2" style={{ fontSize: 12 }}>
                                                <i className="bi bi-qr-code-scan me-1"></i>
                                                {t('transfert.confirmPalette')}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {scanConfirmed && (
                                    <div className="alert alert-success py-2 mb-0" style={{ fontSize: 13 }}>
                                        <i className="bi bi-check2-circle me-2"></i>
                                        {t('transfert.paletteConfirmed')}
                                    </div>
                                )}

                                {scanDestInfo && (
                                    <div className="card border-0 p-3"
                                         style={{ borderRadius: 12, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                                        <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
                                            <i className="bi bi-geo-alt-fill me-1"></i>{t('transfert.destination')}
                                        </div>
                                        <div style={{ fontSize: 22, fontWeight: 900, color: '#15803d', fontFamily: 'monospace' }}>
                                            {scanDestInfo.code}
                                        </div>
                                        {scanDestInfo.zone && (
                                            <div style={{ fontSize: 12, color: '#16a34a' }}>Zone : {scanDestInfo.zone}</div>
                                        )}
                                        <span className="badge mt-2" style={{ background: '#dcfce7', color: '#15803d', fontSize: 11 }}>
                                            <i className="bi bi-check-circle me-1"></i>{t('transfert.free')}
                                        </span>
                                    </div>
                                )}

                                {scanDestInfo && scanFoundPalette && (
                                    <button className="btn btn-success fw-bold"
                                            style={{ borderRadius: 10, fontSize: 14 }}
                                            disabled={scanTransferLoading}
                                            onClick={confirmerTransfertScan}>
                                        {scanTransferLoading
                                            ? <><span className="spinner-border spinner-border-sm me-2" />Transfert...</>
                                            : <><i className="bi bi-check2-all me-2"></i>
                                              {scanFoundPalette.emplacement_code} → {scanDestInfo.code} — Confirmer</>
                                        }
                                    </button>
                                )}

                                <button className="btn btn-outline-secondary btn-sm" onClick={resetScan}>
                                    <i className="bi bi-arrow-counterclockwise me-1"></i>{t('transfert.restart')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Lookup emplacement (en bas) ── */}
            <div className="card border-0 shadow-sm mt-3" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div className="px-4 py-3 d-flex align-items-center gap-2"
                     style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <i className="bi bi-geo-alt-fill" style={{ color: '#003087', fontSize: 15 }}></i>
                    <span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>
                        {t('transfert.lookupTitle')}
                    </span>
                </div>
                <div className="p-4">
                    <div className="row g-3 align-items-start">
                        <div className="col-md-5">
                            <div className="input-group">
                                <input type="text"
                                       className="form-control"
                                       placeholder="Code emplacement..."
                                       value={lookupCode}
                                       onChange={e => { setLookupCode(e.target.value); setLookupResult(null); setLookupError(null); }}
                                       onKeyDown={e => e.key === 'Enter' && handleLookup(lookupCode)}
                                       style={{ fontFamily: 'monospace', fontSize: 14, fontWeight: 600 }} />
                                <button className="btn btn-outline-secondary" title={t('transfert.scan')}
                                        disabled={frameOpen}
                                        onClick={() => setLookupScanOpen(o => !o)}>
                                    <i className={`bi ${lookupScanOpen ? 'bi-x' : 'bi-camera'}`}></i>
                                </button>
                                <button className="btn btn-primary"
                                        disabled={!lookupCode.trim() || lookupLoading}
                                        onClick={() => handleLookup(lookupCode)}>
                                    {lookupLoading
                                        ? <span className="spinner-border spinner-border-sm"></span>
                                        : <><i className="bi bi-search me-1"></i>{t('transfert.search')}</>
                                    }
                                </button>
                            </div>
                            {lookupScanOpen && !frameOpen && (
                                <div className="mt-2">
                                    <div id="lookup-qr-reader" style={{ borderRadius: 8, overflow: 'hidden' }}></div>
                                </div>
                            )}
                        </div>

                        <div className="col-md-7">
                            {!lookupResult && !lookupError && (
                                <div className="text-muted" style={{ fontSize: 13, paddingTop: 8 }}>
                                    <i className="bi bi-info-circle me-1"></i>
                                    {t('transfert.lookupHint')}
                                </div>
                            )}
                            {lookupError && (
                                <div className="alert alert-warning py-2 mb-0" style={{ fontSize: 13 }}>
                                    <i className="bi bi-exclamation-circle me-1"></i>{lookupError}
                                </div>
                            )}
                            {lookupResult && (
                                <div className="card border-0 p-3"
                                     style={{ borderRadius: 12, background: '#fff', border: '1px solid #c7d7fe' }}>
                                    <div className="d-flex align-items-start justify-content-between gap-2">
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: 11, color: '#0f5132', fontWeight: 700, letterSpacing: 1, marginBottom: 2 }}>
                                                <i className="bi bi-geo-alt-fill me-1"></i>
                                                {lookupResult.emplacement_code}
                                                {lookupResult.emplacement_zone && (
                                                    <span className="text-muted fw-normal ms-2">({lookupResult.emplacement_zone})</span>
                                                )}
                                            </div>
                                            <div className="fw-bold" style={{ color: '#003087', fontSize: 15 }}>
                                                {lookupResult.designation}
                                            </div>
                                            <div className="d-flex gap-3 mt-1 flex-wrap" style={{ fontSize: 12, color: '#64748b' }}>
                                                <span><i className="bi bi-boxes me-1"></i>{lookupResult.quantite_recue} {lookupResult.unite}</span>
                                                <span><i className="bi bi-receipt me-1"></i>{lookupResult.rec_num}</span>
                                                {lookupResult.client_nom && (
                                                    <span><i className="bi bi-person me-1"></i>{lookupResult.client_nom}</span>
                                                )}
                                            </div>
                                        </div>
                                        <button className="btn btn-warning btn-sm fw-semibold"
                                                style={{ borderRadius: 8, whiteSpace: 'nowrap', color: '#fff' }}
                                                onClick={() => openFrameFromLookup(lookupResult)}>
                                            <i className="bi bi-arrow-left-right me-1"></i>Transférer
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Modal Signaler un problème ── */}
            {signalerOpen && (
                <>
                    <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}
                         onClick={closeSignaler}></div>
                    <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
                            <div className="modal-content" style={{ borderRadius: 12 }}>
                                <div className="modal-header"
                                     style={{ background: '#dc2626', color: 'white', borderRadius: '12px 12px 0 0' }}>
                                    <h5 className="modal-title" style={{ fontSize: 15 }}>
                                        <i className="bi bi-exclamation-triangle-fill me-2"></i>
                                        Signaler un problème — {t('transfert.traceTitle')}
                                    </h5>
                                    <button type="button" className="btn-close btn-close-white"
                                            onClick={closeSignaler}></button>
                                </div>
                                <div className="modal-body p-4">
                                    {signalerStep === 'scan' ? (
                                        <div className="row g-4">
                                            <div className="col-md-6">
                                                <div className="alert alert-warning py-2 mb-3" style={{ fontSize: 13 }}>
                                                    <i className="bi bi-info-circle me-1"></i>
                                                    {t('transfert.traceHint')}
                                                </div>
                                                <div id="signaler-qr-reader" style={{ borderRadius: 10, overflow: 'hidden' }}></div>
                                                {signalerLoading && (
                                                    <div className="text-center mt-2">
                                                        <span className="spinner-border spinner-border-sm me-2 text-primary"></span>
                                                        <span className="text-muted" style={{ fontSize: 12 }}>Chargement historique...</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="col-md-6 d-flex align-items-center justify-content-center">
                                                <div className="text-center text-muted">
                                                    <i className="bi bi-qr-code-scan"
                                                       style={{ fontSize: '4rem', opacity: 0.2, display: 'block' }}></i>
                                                    <p className="mt-2" style={{ fontSize: 13 }}>
                                                        {t('transfert.traceHint')}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {signalerPalette && (
                                                <div className="alert alert-info py-2 mb-3 d-flex flex-wrap gap-3 align-items-center"
                                                     style={{ fontSize: 13 }}>
                                                    <div>
                                                        <strong>{signalerPalette.designation}</strong>
                                                        <span className="ms-2 text-muted">{signalerPalette.rec_num}</span>
                                                    </div>
                                                    {signalerPalette.emplacement_code && (
                                                        <span>
                                                            <i className="bi bi-geo-alt-fill text-success me-1"></i>
                                                            {t('transfert.currentEmplacement')}
                                                            <strong className="ms-1">{signalerPalette.emplacement_code}</strong>
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            {signalerMouvs.length === 0 ? (
                                                <div className="text-center text-muted py-5">
                                                    <i className="bi bi-clock-history"
                                                       style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                                                    <p className="mt-2">{t('transfert.noMovement')}</p>
                                                </div>
                                            ) : (
                                                <div style={{ overflowX: 'auto' }}>
                                                    <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                                        <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                                            <tr>
                                                                <th className="ps-3 py-2 text-muted fw-semibold" style={{ width: 36 }}>#</th>
                                                                <th className="py-2 text-muted fw-semibold" style={{ width: 130 }}>{t('transfert.date')}</th>
                                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 100 }}>{t('transfert.type')}</th>
                                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.qty')}</th>
                                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.before')}</th>
                                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.after')}</th>
                                                                <th className="py-2 text-muted fw-semibold">{t('transfert.reason')}</th>
                                                                <th className="pe-3 py-2 text-muted fw-semibold" style={{ width: 120 }}>{t('transfert.user')}</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            <MouvTable data={signalerMouvs} />
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                                <div className="modal-footer border-0 pt-0">
                                    {signalerStep === 'result' && (
                                        <button className="btn btn-outline-secondary btn-sm"
                                                onClick={() => { setSignalerStep('scan'); setSignalerMouvs([]); setSignalerPalette(null); }}>
                                            <i className="bi bi-arrow-counterclockwise me-1"></i>{t('transfert.scanOther')}
                                        </button>
                                    )}
                                    <button className="btn btn-outline-danger btn-sm" onClick={closeSignaler}>{t('common.cancel')}</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ── Modal Traçabilité ── */}
            {mouvPalette && (
                <>
                    <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}
                         onClick={() => setMouvPalette(null)}></div>
                    <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
                            <div className="modal-content" style={{ borderRadius: 12 }}>
                                <div className="modal-header"
                                     style={{ background: '#003087', color: 'white', borderRadius: '12px 12px 0 0' }}>
                                    <h5 className="modal-title" style={{ fontSize: 15 }}>
                                        <i className="bi bi-clock-history me-2"></i>
                                        {t('transfert.traceTitle')} — {mouvPalette.designation}
                                    </h5>
                                    <button type="button" className="btn-close btn-close-white"
                                            onClick={() => setMouvPalette(null)}></button>
                                </div>
                                <div className="modal-body p-3">
                                    <div className="d-flex gap-3 mb-3 flex-wrap">
                                        {[
                                            { label: t('transfert.qtyReceived'),      val: `${mouvPalette.quantite_recue} ${mouvPalette.unite}`, color: '#003087', bg: '#eff6ff' },
                                            { label: t('transfert.totalExit'),        val: `-${mouvPalette.qte_sortie || 0} ${mouvPalette.unite}`, color: '#dc2626', bg: '#fef9c3' },
                                            { label: t('transfert.currentRemainder'), val: `${mouvPalette.stock_actuel} ${mouvPalette.unite}`, color: '#15803d', bg: '#f0fdf4' },
                                            { label: t('transfert.currentLocation'),  val: mouvPalette.emplacement_code, color: '#15803d', bg: '#dcfce7', mono: true },
                                        ].map(c => (
                                            <div key={c.label} className="card border-0 px-3 py-2" style={{ background: c.bg, borderRadius: 10 }}>
                                                <div style={{ fontSize: 11, color: '#64748b' }}>{c.label}</div>
                                                <div style={{ fontSize: c.mono ? 18 : 20, fontWeight: 700, color: c.color, fontFamily: c.mono ? 'monospace' : undefined }}>
                                                    {c.val}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {mouvLoading ? (
                                        <div className="text-center py-4">
                                            <span className="spinner-border text-primary"></span>
                                        </div>
                                    ) : mouvData.length === 0 ? (
                                        <div className="text-center text-muted py-5">
                                            <i className="bi bi-clock-history" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                                            <p className="mt-2">{t('transfert.noMovements')}</p>
                                        </div>
                                    ) : (
                                        <div style={{ overflowX: 'auto' }}>
                                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                                <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                                    <tr>
                                                        <th className="ps-3 py-2 text-muted fw-semibold" style={{ width: 36 }}>#</th>
                                                        <th className="py-2 text-muted fw-semibold" style={{ width: 130 }}>{t('transfert.date')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 100 }}>{t('transfert.type')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.qty')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.before')}</th>
                                                        <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('transfert.after')}</th>
                                                        <th className="py-2 text-muted fw-semibold">{t('transfert.reason')}</th>
                                                        <th className="pe-3 py-2 text-muted fw-semibold" style={{ width: 120 }}>{t('transfert.user')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <MouvTable data={mouvData} />
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                                <div className="modal-footer border-0 pt-0">
                                    <button className="btn btn-outline-secondary btn-sm"
                                            onClick={() => setMouvPalette(null)}>{t('common.cancel')}</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ── Modal QR palette ── */}
            {qrPalette && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 2000 }}
                     onClick={() => setQrPalette(null)}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 360 }}
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                                    <i className="bi bi-qr-code me-2"></i>{t('transfert.labelTitle')}
                                </h6>
                                <button className="btn-close" onClick={() => setQrPalette(null)}></button>
                            </div>
                            <div className="modal-body text-center">
                                <div style={{ border: '2px solid #003087', borderRadius: 12, padding: 16, background: '#fff' }}>
                                    <div className="fw-bold mb-1" style={{ color: '#003087', fontSize: 12 }}>
                                        GEODIS · {qrPalette.rec_num}
                                    </div>
                                    <hr style={{ margin: '8px 0', borderColor: '#003087' }} />
                                    <div className="d-flex gap-3 align-items-start mb-2">
                                        <QRCode value={qrPalette.code_qr} size={110} level="M" />
                                        <table style={{ width: '100%', fontSize: 12, textAlign: 'left', borderCollapse: 'collapse' }}>
                                            <tbody>
                                                <tr>
                                                    <td style={{ color: '#888', paddingBottom: 4 }}>{t('transfert.article')}</td>
                                                    <td style={{ fontWeight: 600, paddingBottom: 4 }}>{qrPalette.designation}</td>
                                                </tr>
                                                <tr>
                                                    <td style={{ color: '#888', paddingBottom: 4 }}>{t('transfert.qty')}</td>
                                                    <td style={{ fontWeight: 600, paddingBottom: 4 }}>{qrPalette.quantite_recue} {qrPalette.unite}</td>
                                                </tr>
                                                <tr>
                                                    <td style={{ color: '#888', paddingBottom: 4 }}>{t('placement.emplacement')}</td>
                                                    <td style={{ fontWeight: 600, paddingBottom: 4, color: '#15803d', fontFamily: 'monospace' }}>
                                                        {qrPalette.emplacement_code}
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                    <div style={{ fontSize: 9, color: '#aaa', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                        {qrPalette.code_qr}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm" onClick={() => setQrPalette(null)}>{t('common.cancel')}</button>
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
