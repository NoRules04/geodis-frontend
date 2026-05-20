import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import usePagination from '../../services/usePagination';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';
import ModalRegulation from '../../components/ModalRegulation';

const STATUT_CFG = {
    'VALIDE'      : { bg: '#e0f2fe', color: '#0369a1' },
    'MIS_EN_PLACE': { bg: '#f0fdf4', color: '#15803d' },
};

export default function RegulationStock() {
    const { t } = useTranslation();
    const [filtre,    setFiltre]    = useState('VALIDE,MIS_EN_PLACE');
    const [stockSel,  setStockSel]  = useState(null);
    const [showRegul, setShowRegul] = useState(false);

    const FILTRES = [
        { key: 'VALIDE,MIS_EN_PLACE', label: t('stock.all'),       icon: 'bi-list-ul',       bg: '#f1f5f9', color: '#475569' },
        { key: 'VALIDE',              label: t('stock.validated'),  icon: 'bi-check2-circle', bg: '#e0f2fe', color: '#0369a1' },
        { key: 'MIS_EN_PLACE',        label: t('stock.placed'),     icon: 'bi-geo-alt-fill',  bg: '#f0fdf4', color: '#15803d' },
    ];

    const {
        items, total, page, pages, perPage,
        search, loading,
        setPage, setPerPage, setSearch, refresh
    } = usePagination('/api/stock_paginated', { statut: filtre });

    const statutBadge = (statut) => {
        const cfg = STATUT_CFG[statut] || { bg: '#f1f5f9', color: '#475569' };
        const label = statut === 'VALIDE' ? t('stock.validated') : statut === 'MIS_EN_PLACE' ? t('stock.placed') : statut;
        return (
            <span className="badge" style={{ background: cfg.bg, color: cfg.color, fontSize: 11, padding: '4px 8px' }}>
                {label}
            </span>
        );
    };

    const ouvrirRegul = (s) => {
        setStockSel(s);
        setShowRegul(true);
    };

    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-gear-wide-connected me-2"></i>{t('stock.regulation')}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {t('stock.regulationSubtitle')}
                    </span>
                </div>
                <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 10 }}>
                    <div className="text-muted" style={{ fontSize: 11 }}>{t('stock.article')}</div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#003087' }}>{total}</div>
                </div>
            </div>

            {/* ── Filtres + Recherche ── */}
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
            {loading ? <Spinner /> : items.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <i className="bi bi-gear-wide-connected" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                    <p className="mt-2">{t('stock.noStock')}</p>
                </div>
            ) : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 12, overflow: 'hidden' }}>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="table table-hover table-sm mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc' }}>
                                    <tr>
                                        <th className="ps-4 py-3 text-muted fw-semibold">{t('stock.article')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('stock.client')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 100 }}>{t('stock.currentQty')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 120 }}>{t('stock.status')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 130 }}>{t('stock.location')}</th>
                                        <th className="pe-4 py-3 text-muted fw-semibold text-end" style={{ width: 120 }}>{t('common.actions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map(s => (
                                        <tr key={s.id_stock}
                                            style={{
                                                borderLeft: s.statut === 'MIS_EN_PLACE'
                                                    ? '3px solid #16a34a'
                                                    : '3px solid #0369a1'
                                            }}>
                                            <td className="ps-4">
                                                <div className="fw-semibold">{s.designation}</div>
                                                <div className="text-muted" style={{ fontSize: 11 }}>
                                                    {s.code_barre && (
                                                        <span className="me-2"><i className="bi bi-upc me-1"></i>{s.code_barre}</span>
                                                    )}
                                                    {s.unite}
                                                </div>
                                            </td>
                                            <td style={{ fontWeight: 500 }}>{s.client_nom || '—'}</td>
                                            <td className="text-center">
                                                <span style={{ fontSize: 20, fontWeight: 700, color: '#003087' }}>
                                                    {s.quantite}
                                                </span>
                                                {s.unite && (
                                                    <span className="text-muted ms-1" style={{ fontSize: 11 }}>{s.unite}</span>
                                                )}
                                            </td>
                                            <td className="text-center">{statutBadge(s.statut)}</td>
                                            <td className="text-center">
                                                {s.emplacement ? (
                                                    <span className="badge"
                                                          style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                        <i className="bi bi-geo-alt me-1"></i>{s.emplacement}
                                                        {s.zone && (
                                                            <span className="text-muted ms-1" style={{ fontWeight: 400 }}>({s.zone})</span>
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted" style={{ fontSize: 11 }}>
                                                        <i className="bi bi-dash me-1"></i>{t('stock.noLocation')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="pe-4 text-end">
                                                <button className="btn btn-sm btn-outline-primary fw-semibold"
                                                        style={{ borderRadius: 8 }}
                                                        onClick={() => ouvrirRegul(s)}>
                                                    <i className="bi bi-gear-wide-connected me-1"></i>{t('stock.regulate')}
                                                </button>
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

            <ModalRegulation
                show={showRegul}
                onClose={() => { setShowRegul(false); setStockSel(null); }}
                stockData={stockSel}
                onSuccess={refresh}
            />
        </>
    );
}
