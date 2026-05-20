import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-qr-code';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';

const STATUT_BADGE = {
    libre  : 'bg-success',
    occupe : 'bg-danger',
    reserve: 'bg-warning text-dark',
};

const TYPE_META = {
    etagere: { icon: 'bi-grid-3x3' },
    frigo  : { icon: 'bi-snow'       },
    sol    : { icon: 'bi-layers'     },
    picking: { icon: 'bi-hand-index' },
    palette: { icon: 'bi-box-seam'   },
};

export default function EntrepotDetail() {
    const { t }      = useTranslation();
    const { id }     = useParams();
    const navigate   = useNavigate();
    const { flash }  = useFlash();

    const [entrepot,             setEntrepot]             = useState(null);
    const [loading,              setLoading]              = useState(true);
    const [qrEmplace,            setQrEmplace]            = useState(null);
    const [showMagasinModal,     setShowMagasinModal]     = useState(false);
    const [magasinForm,          setMagasinForm]          = useState({ nom: '', description: '' });
    const [showEmplacementModal, setShowEmplacementModal] = useState(false);
    const [empForm,              setEmpForm]              = useState({
        id_magasin: null, code: '', type: 'etagere', statut: 'libre', zone: 'stockage'
    });

    const load = async () => {
        try {
            const resp = await api.get('/api/entrepots');
            const e = resp.data.find((x) => x.id_entrepot == id);
            if (e) setEntrepot(e);
            else { flash('danger', t('entrepots.noWarehouse')); navigate('/entrepots'); }
        } catch {
            flash('danger', t('common.errorLoading'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [id]);

    const handleAjouterMagasin = async (e) => {
        e.preventDefault();
        try {
            await api.post('/api/magasins', { ...magasinForm, id_entrepot: parseInt(id) });
            flash('success', t('common.save'));
            setShowMagasinModal(false);
            setMagasinForm({ nom: '', description: '' });
            load();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.errorLoading'));
        }
    };

    const supprimerMagasin = async (m) => {
        if (!window.confirm(t('common.deleteQuestion', { name: m.nom }))) return;
        try {
            await api.delete(`/api/magasins/${m.id_magasin}`);
            flash('warning', t('common.deleted'));
            load();
        } catch { flash('danger', t('common.errorLoading')); }
    };

    const ouvrirAjoutEmplacement = (id_magasin) => {
        setEmpForm({ id_magasin, code: '', type: 'etagere', statut: 'libre', zone: 'stockage' });
        setShowEmplacementModal(true);
    };

    const handleAjouterEmplacement = async (e) => {
        e.preventDefault();
        try {
            await api.post('/api/emplacements', empForm);
            flash('success', t('common.save'));
            setShowEmplacementModal(false);
            load();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.errorLoading'));
        }
    };

    const supprimerEmplacement = async (emp) => {
        if (!window.confirm(t('common.deleteQuestion', { name: emp.code }))) return;
        try {
            await api.delete(`/api/emplacements/${emp.id_emplacement}`);
            flash('warning', t('common.deleted'));
            load();
        } catch { flash('danger', t('common.errorLoading')); }
    };

    if (loading || !entrepot) return <Spinner />;

    return (
        <>
            {/* ── En-tête ───────────────────────────────────────────────── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h4 style={{ color: '#003087', marginBottom: 4 }}>{entrepot.nom}</h4>
                    <div className="d-flex align-items-center gap-2 text-muted">
                        <i className="bi bi-geo-alt"></i>
                        <span>{entrepot.ville || '—'} — {entrepot.adresse || '—'}</span>
                    </div>
                </div>
                <div className="d-flex gap-2">
                    <button onClick={() => setShowMagasinModal(true)} className="btn btn-primary btn-sm">
                        <i className="bi bi-plus-circle me-1"></i>{t('entrepots.add')}
                    </button>
                    <Link to="/entrepots" className="btn btn-outline-secondary btn-sm">
                        <i className="bi bi-arrow-left me-1"></i>{t('common.cancel')}
                    </Link>
                </div>
            </div>

            {/* ── Liste magasins / emplacements ─────────────────────────── */}
            <div className="row g-3">
                {(entrepot.magasins || []).length === 0 ? (
                    <div className="col-12 text-center py-5 text-muted">
                        <i className="bi bi-shop" style={{ fontSize: '3rem' }}></i>
                        <p className="mt-3">{t('entrepots.noWarehouse')}</p>
                        <button onClick={() => setShowMagasinModal(true)} className="btn btn-primary mt-2">
                            {t('entrepots.addFirst')}
                        </button>
                    </div>
                ) : entrepot.magasins.map((m) => (
                    <div key={m.id_magasin} className="col-12">
                        <div className="card" style={{ borderRadius: 12, border: '1px solid #e8ecf0' }}>
                            <div className="card-header d-flex justify-content-between align-items-center py-3 px-4"
                                 style={{ background: 'white', borderRadius: '12px 12px 0 0' }}>
                                <div className="d-flex align-items-center gap-3">
                                    <div style={{ width: 40, height: 40, borderRadius: 10,
                                                  background: '#e8f0fe', color: '#003087',
                                                  display: 'flex', alignItems: 'center',
                                                  justifyContent: 'center', fontSize: 18 }}>
                                        <i className="bi bi-shop"></i>
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 15 }}>{m.nom}</div>
                                        <div className="text-muted" style={{ fontSize: 12 }}>
                                            {m.description || t('common.noItems')} — {(m.emplacements || []).length} emplacement(s)
                                        </div>
                                    </div>
                                </div>
                                <div className="d-flex gap-2">
                                    <button onClick={() => ouvrirAjoutEmplacement(m.id_magasin)}
                                            className="btn btn-sm btn-success">
                                        <i className="bi bi-plus-circle me-1"></i>Ajouter emplacement
                                    </button>
                                    <button onClick={() => supprimerMagasin(m)}
                                            className="btn btn-sm btn-outline-danger">
                                        <i className="bi bi-trash"></i>
                                    </button>
                                </div>
                            </div>
                            <div className="card-body p-0">
                                {(m.emplacements || []).length === 0 ? (
                                    <div className="text-center text-muted py-4">
                                        <i className="bi bi-inbox" style={{ fontSize: '2rem' }}></i>
                                        <p className="mt-2" style={{ fontSize: 13 }}>{t('common.noItems')}</p>
                                    </div>
                                ) : (
                                    <div className="row g-3 p-3">
                                        {m.emplacements.map((emp) => (
                                            <div key={emp.id_emplacement} className="col-md-3 col-sm-6">
                                                <div className="card h-100" style={{ borderRadius: 10 }}>
                                                    <div className="card-body p-3">
                                                        <div className="d-flex justify-content-between align-items-start mb-2">
                                                            <code style={{ fontSize: 14, fontWeight: 600, color: '#003087' }}>
                                                                {emp.code}
                                                            </code>
                                                            <span className={`badge ${STATUT_BADGE[emp.statut] || 'bg-secondary'}`}
                                                                  style={{ fontSize: 10 }}>
                                                                {emp.statut}
                                                            </span>
                                                        </div>
                                                        <div className="d-flex align-items-center gap-1 mb-1">
                                                            <i className={`bi ${TYPE_META[emp.type]?.icon || 'bi-box'} text-muted`} style={{ fontSize: 12 }}></i>
                                                            <span style={{ fontSize: 12, color: '#555' }}>{emp.type}</span>
                                                        </div>
                                                        <div className="d-flex align-items-center gap-1 mb-2">
                                                            <i className="bi bi-diagram-2 text-muted" style={{ fontSize: 12 }}></i>
                                                            <span style={{ fontSize: 12, color: '#888' }}>Zone : {emp.zone}</span>
                                                        </div>
                                                        <div className="d-flex justify-content-center mt-1">
                                                            <QRCode value={emp.code} size={60} level="M" />
                                                        </div>
                                                    </div>
                                                    <div className="card-footer bg-transparent p-2 d-flex gap-1">
                                                        <button onClick={() => setQrEmplace(emp)}
                                                                className="btn btn-sm btn-outline-primary flex-fill"
                                                                style={{ fontSize: 11 }}>
                                                            <i className="bi bi-qr-code"></i> QR
                                                        </button>
                                                        <button onClick={() => supprimerEmplacement(emp)}
                                                                className="btn btn-sm btn-outline-danger"
                                                                style={{ fontSize: 11 }}>
                                                            <i className="bi bi-trash"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* ── Modal QR emplacement ──────────────────────────────────── */}
            {qrEmplace && (
                <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 4000 }}
                     onClick={() => setQrEmplace(null)}>
                    <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 320 }}
                         onClick={e => e.stopPropagation()}>
                        <div className="modal-content" style={{ borderRadius: 14 }}>
                            <div className="modal-header border-0 pb-0">
                                <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                                    <i className="bi bi-geo-alt-fill me-2"></i>QR Emplacement
                                </h6>
                                <button className="btn-close" onClick={() => setQrEmplace(null)}></button>
                            </div>
                            <div className="modal-body text-center" id="qr-print-zone">
                                <div style={{ border: '2px solid #003087', borderRadius: 12,
                                              padding: 20, background: '#fff' }}>
                                    <div style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>
                                        GEODIS · EMPLACEMENT
                                    </div>
                                    <div style={{ fontSize: 24, fontWeight: 900, color: '#003087',
                                                  fontFamily: 'monospace', marginBottom: 12 }}>
                                        {qrEmplace.code}
                                    </div>
                                    <div className="d-flex justify-content-center mb-2">
                                        <QRCode value={qrEmplace.code} size={160} level="M" />
                                    </div>
                                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 8 }}>
                                        {qrEmplace.type} · Zone {qrEmplace.zone}
                                        <span className={`badge ms-2 ${STATUT_BADGE[qrEmplace.statut] || 'bg-secondary'}`}
                                              style={{ fontSize: 10 }}>
                                            {qrEmplace.statut}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer border-0 pt-0">
                                <button className="btn btn-outline-secondary btn-sm"
                                        onClick={() => setQrEmplace(null)}>Fermer</button>
                                <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                                    <i className="bi bi-printer me-1"></i>Imprimer
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Modal Ajout Magasin ───────────────────────────────────── */}
            {showMagasinModal && (
                <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 4000 }}>
                    <div className="modal-dialog">
                        <div className="modal-content">
                            <form onSubmit={handleAjouterMagasin}>
                                <div className="modal-header">
                                    <h5 className="modal-title">{t('entrepots.add')}</h5>
                                    <button type="button" className="btn-close"
                                            onClick={() => setShowMagasinModal(false)}></button>
                                </div>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">{t('clientForm.name')} <span className="text-danger">*</span></label>
                                        <input type="text" value={magasinForm.nom}
                                               onChange={(e) => setMagasinForm({ ...magasinForm, nom: e.target.value })}
                                               className="form-control" required />
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Description</label>
                                        <textarea value={magasinForm.description}
                                                  onChange={(e) => setMagasinForm({ ...magasinForm, description: e.target.value })}
                                                  className="form-control" rows={2} />
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-outline-secondary"
                                            onClick={() => setShowMagasinModal(false)}>{t('common.cancel')}</button>
                                    <button type="submit" className="btn btn-primary">{t('common.save')}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Modal Ajout Emplacement ───────────────────────────────── */}
            {showEmplacementModal && (
                <div className="modal show d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 4000 }}>
                    <div className="modal-dialog">
                        <div className="modal-content">
                            <form onSubmit={handleAjouterEmplacement}>
                                <div className="modal-header">
                                    <h5 className="modal-title">
                                        <i className="bi bi-geo-alt-fill me-2 text-success"></i>
                                        Ajouter un emplacement
                                    </h5>
                                    <button type="button" className="btn-close"
                                            onClick={() => setShowEmplacementModal(false)}></button>
                                </div>
                                <div className="modal-body">
                                    <div className="mb-3">
                                        <label className="form-label">Code <span className="text-danger">*</span></label>
                                        <input type="text" value={empForm.code}
                                               onChange={(e) => setEmpForm({ ...empForm, code: e.target.value })}
                                               className="form-control" placeholder="ex: A-01-01" required />
                                    </div>
                                    <div className="row">
                                        <div className="col-md-6 mb-3">
                                            <label className="form-label">Type</label>
                                            <select value={empForm.type}
                                                    onChange={(e) => setEmpForm({ ...empForm, type: e.target.value })}
                                                    className="form-select">
                                                <option value="etagere">Étagère</option>
                                                <option value="frigo">Frigo</option>
                                                <option value="sol">Sol</option>
                                                <option value="picking">Picking</option>
                                                <option value="palette">Palette</option>
                                            </select>
                                        </div>
                                        <div className="col-md-6 mb-3">
                                            <label className="form-label">Statut</label>
                                            <select value={empForm.statut}
                                                    onChange={(e) => setEmpForm({ ...empForm, statut: e.target.value })}
                                                    className="form-select">
                                                <option value="libre">Libre</option>
                                                <option value="occupe">Occupé</option>
                                                <option value="reserve">Réservé</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label">Zone</label>
                                        <select value={empForm.zone}
                                                onChange={(e) => setEmpForm({ ...empForm, zone: e.target.value })}
                                                className="form-select">
                                            <option value="stockage">Stockage</option>
                                            <option value="picking">Picking</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="modal-footer">
                                    <button type="button" className="btn btn-outline-secondary"
                                            onClick={() => setShowEmplacementModal(false)}>{t('common.cancel')}</button>
                                    <button type="submit" className="btn btn-primary">{t('common.save')}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
