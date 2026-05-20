import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-qr-code';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';
import { useFlash } from '../../context/FlashContext';
import api from '../../services/api';

export default function StockListe() {
    const { t } = useTranslation();
    const { flash } = useFlash();

    const {
        items: palettes, total, page, pages, perPage,
        search, loading,
        setPage, setPerPage, setSearch, refresh
    } = usePagination('/api/palettes_validees');

    // ── Modales stock ──
    const [qrPalette, setQrPalette] = useState(null);

    // ── Scan & Affecter ──
    const [scanOpen,    setScanOpen]    = useState(false);
    const [scanStep,    setScanStep]    = useState(1);
    const [scanPalette, setScanPalette] = useState(null);
    const [scanEmplace, setScanEmplace] = useState(null);
    const [scanError,   setScanError]   = useState(null);
    const [scanLoading, setScanLoading] = useState(false);
    const [scanSuccess, setScanSuccess] = useState(null);

    const scannerRef   = useRef(null);
    const scanStepRef  = useRef(1);
    const scanPaletRef = useRef(null);

    useEffect(() => { scanStepRef.current  = scanStep;    }, [scanStep]);
    useEffect(() => { scanPaletRef.current = scanPalette; }, [scanPalette]);

    useEffect(() => {
        if (!scanOpen) { stopScanner(); return; }
        const tid = setTimeout(() => {
            if (!window.Html5QrcodeScanner) {
                const s = document.createElement('script');
                s.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
                s.onload = initScanner;
                document.body.appendChild(s);
            } else {
                initScanner();
            }
        }, 120);
        return () => { clearTimeout(tid); stopScanner(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scanOpen]);

    const stopScanner = () => {
        if (scannerRef.current) {
            try { scannerRef.current.clear(); } catch (_) {}
            scannerRef.current = null;
        }
    };

    const initScanner = () => {
        if (!window.Html5QrcodeScanner || scannerRef.current) return;
        try {
            scannerRef.current = new window.Html5QrcodeScanner(
                'stock-qr-reader',
                { fps: 10, qrbox: { width: 220, height: 220 } }
            );
            scannerRef.current.render(decoded => handleScan(decoded), () => {});
        } catch (_) {}
    };

    const handleScan = async (code) => {
        const val = (code || '').trim();
        if (!val || scanLoading) return;
        setScanError(null);

        if (scanStepRef.current === 1) {
            setScanLoading(true);
            try {
                const r = await api.get('/api/palette/by_qr', { params: { qr: val } });
                if (r.data.is_assigned) {
                    setScanError('Cette palette est déjà mis en place. Utilisez la page Transfert pour la localiser.');
                } else {
                    setScanPalette(r.data);
                    setScanStep(2);
                    scanStepRef.current = 2;
                }
            } catch (err) {
                setScanError(err.response?.data?.error || 'QR palette non trouvé');
            } finally {
                setScanLoading(false);
            }
        } else if (scanStepRef.current === 2) {
            setScanLoading(true);
            try {
                const re = await api.get('/api/emplacements/by_code', { params: { code: val } });
                if (re.data.statut === 'occupe') {
                    setScanError(`Emplacement ${val} déjà occupé — choisissez un emplacement libre.`);
                } else {
                    setScanEmplace(re.data);
                }
            } catch (err) {
                setScanError(err.response?.data?.error || 'Emplacement introuvable');
            } finally {
                setScanLoading(false);
            }
        }
    };

    const confirmerAffectation = async () => {
        const pal = scanPaletRef.current;
        if (!pal || !scanEmplace) return;
        setScanLoading(true);
        setScanError(null);
        try {
            await api.put(`/api/detail_reception/${pal.id_detail_reception}/emplacement`, {
                id_emplacement: scanEmplace.id_emplacement
            });
            setScanSuccess(`Palette affectée à l'emplacement ${scanEmplace.code}`);
            flash('success', `${pal.designation} → ${scanEmplace.code} (MIS EN PLACE)`);
            refresh();
            setTimeout(() => { setScanSuccess(null); resetScan(); }, 2500);
        } catch (err) {
            setScanError(err.response?.data?.error || "Erreur d'affectation");
        } finally {
            setScanLoading(false);
        }
    };

    const resetScan = () => {
        setScanStep(1);
        scanStepRef.current = 1;
        setScanPalette(null);
        setScanEmplace(null);
        setScanError(null);
        setScanSuccess(null);
    };


    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-archive me-2"></i>{t('placement.title')}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {t('placement.subtitle')}
                    </span>
                </div>
                <div className="card px-4 py-2 border-0 shadow-sm"
                     style={{ borderRadius: 10, borderLeft: '3px solid #003087' }}>
                    <div className="text-muted" style={{ fontSize: 12 }}>{t('common.total')}</div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#003087' }}>{total}</div>
                </div>
            </div>

            {/* ── Scan palette ── */}
            <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div className="px-4 py-3 d-flex align-items-center justify-content-between"
                     style={{ background: '#003087', cursor: 'pointer' }}
                     onClick={() => { setScanOpen(o => !o); if (scanOpen) resetScan(); }}>
                    <span style={{ color: '#fff', fontWeight: 600, fontSize: 13 }}>
                        <i className="bi bi-upc-scan me-2"></i>{t('placement.scanTitle')}
                    </span>
                    <i className={`bi ${scanOpen ? 'bi-chevron-up' : 'bi-chevron-down'} text-white`}></i>
                </div>

                {scanOpen && (
                    <div className="p-4" style={{ background: '#f8fafc' }}>

                        {/* Barre de progression 2 étapes */}
                        {(
                            <div className="d-flex align-items-center gap-3 mb-4">
                                {[
                                    { n: 1, label: 'Scan QR palette' },
                                    { n: 2, label: 'Scan emplacement' },
                                ].map((st, i) => (
                                    <div key={st.n} className="d-flex align-items-center gap-2" style={{ flex: 1 }}>
                                        {i > 0 && <div style={{
                                            flex: 1, height: 2,
                                            background: scanPalette ? '#003087' : '#e2e8f0'
                                        }}></div>}
                                        <div style={{
                                            width: 28, height: 28, borderRadius: '50%',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontWeight: 700, fontSize: 13,
                                            background: scanStep > st.n ? '#16a34a' : scanStep === st.n ? '#003087' : '#e2e8f0',
                                            color: scanStep >= st.n ? '#fff' : '#94a3b8',
                                        }}>
                                            {scanStep > st.n
                                                ? <i className="bi bi-check-lg" style={{ fontSize: 12 }}></i>
                                                : st.n}
                                        </div>
                                        <span style={{
                                            fontWeight: 600, fontSize: 13,
                                            color: scanStep === st.n ? '#003087' : '#94a3b8'
                                        }}>{st.label}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="row g-4">
                            {/* Caméra */}
                            <div className="col-md-6">
                                <div className="text-center mb-2">
                                    {scanEmplace ? (
                                        <span className="badge px-3 py-2" style={{ background: '#16a34a', fontSize: 12 }}>
                                            <i className="bi bi-check2-all me-1"></i>
                                            {t('placement.bothScanned')}
                                        </span>
                                    ) : (
                                        <span className="badge px-3 py-2" style={{
                                            background: scanStep === 1 ? '#003087' : '#f59e0b', fontSize: 12
                                        }}>
                                            <i className={`bi ${scanStep === 1 ? 'bi-qr-code-scan' : 'bi-geo-alt'} me-1`}></i>
                                            {scanStep === 1
                                                ? t('placement.stepScanPalette')
                                                : t('placement.stepScanEmplacement')}
                                        </span>
                                    )}
                                </div>
                                <div id="stock-qr-reader" style={{ borderRadius: 10, overflow: 'hidden' }}></div>
                                {scanLoading && (
                                    <div className="text-center mt-2">
                                        <span className="spinner-border spinner-border-sm me-2 text-primary"></span>
                                        <span className="text-muted" style={{ fontSize: 12 }}>{t('common.search')}...</span>
                                    </div>
                                )}
                            </div>

                            {/* Résultats */}
                            <div className="col-md-6 d-flex flex-column gap-3 justify-content-center">

                                {scanError && (
                                    <div className="alert alert-danger py-2 mb-0" style={{ fontSize: 13 }}>
                                        <i className="bi bi-exclamation-circle me-2"></i>{scanError}
                                    </div>
                                )}

                                {scanSuccess && (
                                    <div className="alert alert-success py-2 mb-0" style={{ fontSize: 13 }}>
                                        <i className="bi bi-check2-circle me-2"></i>{scanSuccess}
                                    </div>
                                )}

                                {!scanPalette && !scanError && !scanSuccess && (
                                    <div className="text-center text-muted py-3" style={{ fontSize: 13 }}>
                                        <i className="bi bi-camera"
                                           style={{ fontSize: '2.5rem', display: 'block', marginBottom: 8, opacity: 0.3 }}></i>
                                        {t('placement.scanPaletteHint')}
                                    </div>
                                )}

                                {/* Infos palette */}
                                {scanPalette && (
                                    <div className="card border-0 p-3"
                                         style={{ borderLeft: '4px solid #003087', borderRadius: 10, background: '#fff' }}>
                                        <div style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: 700 }}>
                                            <i className="bi bi-check-circle-fill text-primary me-1"></i>{t('placement.palette')}
                                        </div>
                                        <div className="fw-bold mt-1" style={{ color: '#003087', fontSize: 15 }}>
                                            {scanPalette.designation}
                                        </div>
                                        <div className="d-flex gap-3 mt-1 flex-wrap" style={{ fontSize: 12, color: '#64748b' }}>
                                            <span><i className="bi bi-boxes me-1"></i>{scanPalette.quantite_recue} {scanPalette.unite}</span>
                                            <span><i className="bi bi-receipt me-1"></i>{scanPalette.rec_num}</span>
                                        </div>
                                    </div>
                                )}

                                {/* Emplacement scanné (étape 2) */}
                                {scanEmplace && (
                                    <div className="card border-0 p-3"
                                         style={{ borderLeft: '4px solid #16a34a', borderRadius: 10, background: '#fff' }}>
                                        <div style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: 700 }}>
                                            <i className="bi bi-check-circle-fill text-success me-1"></i>{t('placement.emplacement')}
                                        </div>
                                        <div className="fw-bold mt-1" style={{ color: '#16a34a', fontSize: 18 }}>
                                            <code>{scanEmplace.code}</code>
                                        </div>
                                        {scanEmplace.zone && (
                                            <div style={{ fontSize: 12, color: '#64748b' }}>Zone : {scanEmplace.zone}</div>
                                        )}
                                    </div>
                                )}

                                {/* Instruction étape 2 */}
                                {scanPalette && !scanEmplace && !scanError && !scanSuccess && (
                                    <div className="text-center text-muted" style={{ fontSize: 12 }}>
                                        <i className="bi bi-geo-alt"
                                           style={{ fontSize: '1.5rem', display: 'block', marginBottom: 4, opacity: 0.4 }}></i>
                                        {t('placement.scanEmplacementHint')}
                                    </div>
                                )}

                                {/* Bouton Valider */}
                                {scanPalette && scanEmplace && !scanSuccess && (
                                    <button
                                        className="btn btn-success fw-bold"
                                        style={{ borderRadius: 10, fontSize: 14 }}
                                        disabled={scanLoading}
                                        onClick={confirmerAffectation}>
                                        {scanLoading
                                            ? <><span className="spinner-border spinner-border-sm me-2" />{t('placement.validating')}</>
                                            : <><i className="bi bi-check2-all me-2"></i>{t('placement.validate')}</>
                                        }
                                    </button>
                                )}

                                {(scanPalette || scanError) && !scanSuccess && (
                                    <button className="btn btn-outline-secondary btn-sm" onClick={resetScan}>
                                        <i className="bi bi-arrow-counterclockwise me-1"></i>{t('placement.restart')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}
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

            {/* ── Tableau stock ── */}
            {loading ? <Spinner /> : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 14, overflow: 'hidden' }}>
                        <div className="card-body p-0" style={{ overflowX: 'auto' }}>
                            <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f0f4ff', borderBottom: '2px solid #c7d7fe' }}>
                                    <tr>
                                        <th className="ps-3 py-3 text-muted fw-semibold" style={{ width: 110 }}>{t('placement.receptionNum')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('placement.article')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('placement.client')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 90 }}>{t('placement.qty')}</th>
                                        <th className="pe-3 py-3 text-end text-muted fw-semibold" style={{ width: 60 }}>QR</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {palettes.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="text-center text-muted py-5">
                                                <i className="bi bi-archive"
                                                   style={{ fontSize: '3rem', display: 'block', opacity: 0.2 }}></i>
                                                <p className="mt-2">{t('common.noItems')}</p>
                                            </td>
                                        </tr>
                                    ) : palettes.map(p => (
                                        <tr key={p.id_detail_reception}
                                            style={{ borderLeft: '3px solid #1d4ed8' }}>
                                            {/* N° réception */}
                                            <td className="ps-3">
                                                <span className="badge px-2 py-1"
                                                      style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                    {p.rec_num}
                                                </span>
                                            </td>
                                            {/* Article */}
                                            <td>
                                                <div className="fw-semibold">{p.designation}</div>
                                                {p.code_barre && (
                                                    <div className="text-muted" style={{ fontSize: 11 }}>
                                                        <i className="bi bi-upc me-1"></i>{p.code_barre}
                                                    </div>
                                                )}
                                            </td>
                                            {/* Client */}
                                            <td className="text-muted" style={{ fontSize: 12 }}>{p.client_nom || '—'}</td>
                                            {/* Qté */}
                                            <td className="text-center fw-bold" style={{ color: '#1d4ed8' }}>
                                                {p.quantite_recue}
                                                {p.unite && (
                                                    <span className="text-muted ms-1" style={{ fontSize: 10 }}>{p.unite}</span>
                                                )}
                                            </td>
                                            {/* QR */}
                                            <td className="pe-3 text-end">
                                                {p.code_qr ? (
                                                    <button
                                                        className="btn btn-sm btn-outline-secondary"
                                                        title="Étiquette QR"
                                                        onClick={() => setQrPalette(p)}>
                                                        <i className="bi bi-qr-code"></i>
                                                    </button>
                                                ) : <span className="text-muted">—</span>}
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


            {/* ── Modal QR étiquette (depuis scan) ── */}
            {qrPalette && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 2000 }}
                     onClick={() => setQrPalette(null)}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 340 }}
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                                    <i className="bi bi-qr-code me-2"></i>{t('placement.labelTitle')}
                                </h6>
                                <button className="btn-close" onClick={() => setQrPalette(null)}></button>
                            </div>
                            <div className="modal-body text-center" id="qr-print-zone">
                                <div style={{ border: '2px solid #003087', borderRadius: 12, padding: 16, background: '#fff' }}>
                                    <QRCode value={qrPalette.code_qr} size={160} level="M" />
                                    <div className="mt-2 fw-bold" style={{ color: '#003087', fontSize: 13 }}>
                                        {qrPalette.designation}
                                    </div>
                                    <div style={{ fontSize: 9, color: '#aaa', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                        {qrPalette.code_qr}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm" onClick={() => setQrPalette(null)}>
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
        </>
    );
}
