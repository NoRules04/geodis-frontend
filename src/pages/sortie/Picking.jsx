import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';

export default function SortiePicking() {
    const { id_commande } = useParams();
    const navigate        = useNavigate();
    const { flash }       = useFlash();

    const [commande,    setCommande]    = useState(null);
    const [pickingList, setPickingList] = useState([]);
    const [loading,     setLoading]     = useState(true);
    const [confirming,  setConfirming]  = useState(false);
    const [scanned,     setScanned]     = useState({});   // id_detail_commande → true
    const [scanCode,    setScanCode]    = useState('');
    const [scanMsg,     setScanMsg]     = useState(null); // { type, text }
    const scanRef = useRef(null);

    const load = async () => {
        try {
            const [cmdResp, pickResp] = await Promise.all([
                api.get(`/api/commandes/${id_commande}`),
                api.get(`/api/commandes/${id_commande}/picking-list`),
            ]);
            setCommande(cmdResp.data);
            setPickingList(pickResp.data);
        } catch {
            flash('danger', 'Erreur lors du chargement');
            navigate('/sortie');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [id_commande]);

    useEffect(() => {
        if (!loading) setTimeout(() => scanRef.current?.focus(), 100);
    }, [loading]);

    const handleScan = (code) => {
        const val = (code || scanCode).trim();
        setScanCode('');
        if (!val) return;

        const item = pickingList.find(
            d => d.code_barre && d.code_barre.toLowerCase() === val.toLowerCase()
        );

        if (!item) {
            setScanMsg({ type: 'danger', text: `Code inconnu : ${val}` });
            return;
        }
        if (scanned[item.id_detail_commande]) {
            setScanMsg({ type: 'warning', text: `${item.designation} déjà prélevé` });
            return;
        }
        setScanned(prev => ({ ...prev, [item.id_detail_commande]: true }));
        setScanMsg({ type: 'success', text: `✓ ${item.designation} prélevé` });
        setTimeout(() => setScanMsg(null), 3000);
    };

    const toggleMarquer = (id) => {
        setScanned(prev => {
            const copy = { ...prev };
            if (copy[id]) delete copy[id];
            else copy[id] = true;
            return copy;
        });
    };

    const nbScanned = pickingList.filter(d => scanned[d.id_detail_commande]).length;
    const allDone   = nbScanned === pickingList.length && pickingList.length > 0;
    const pct       = pickingList.length > 0 ? Math.round((nbScanned / pickingList.length) * 100) : 0;

    const confirmerExpedition = async () => {
        if (!allDone) return;
        if (!window.confirm(`Confirmer l'expédition de la commande ${commande?.num_commande} ?`)) return;
        setConfirming(true);
        try {
            await api.post(`/api/commandes/${id_commande}/expedier`);
            flash('success', `Commande ${commande?.num_commande} expédiée — stock mis à jour`);
            navigate('/sortie');
        } catch (err) {
            if (err.response?.status === 409) {
                const erreurs = err.response.data.erreurs || [];
                flash('danger', `Stock insuffisant : ${erreurs.map(e => e.designation).join(', ')}`);
            } else {
                flash('danger', err.response?.data?.error || "Erreur lors de l'expédition");
            }
        } finally {
            setConfirming(false);
        }
    };

    if (loading || !commande) return <Spinner />;

    const isExpedied = commande.statut === 'expedie';

    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 4 }}>
                        <i className="bi bi-geo-alt-fill me-2"></i>Préparation de commande
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        <span className="badge me-2" style={{ background: '#e8f0fe', color: '#003087', fontFamily: 'monospace', fontSize: 12 }}>
                            {commande.num_commande}
                        </span>
                        {commande.nom_client}
                        {commande.date_livraison_prevue && (
                            <span className="ms-2">
                                <i className="bi bi-calendar-check me-1 text-primary"></i>
                                Livraison prévue : {commande.date_livraison_prevue}
                            </span>
                        )}
                    </span>
                </div>
                <Link to="/sortie" className="btn btn-outline-secondary btn-sm">
                    <i className="bi bi-arrow-left me-1"></i>Retour commandes
                </Link>
            </div>

            {/* ── Barre de progression ── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="d-flex align-items-center justify-content-between mb-2">
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>
                        <i className="bi bi-check2-circle me-1 text-success"></i>
                        Articles prélevés : <strong style={{ color: '#15803d' }}>{nbScanned}</strong> / {pickingList.length}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: allDone ? '#15803d' : '#003087' }}>
                        {pct}%
                    </span>
                </div>
                <div className="progress" style={{ height: 10, borderRadius: 6 }}>
                    <div className="progress-bar"
                         style={{
                             width: `${pct}%`,
                             background: allDone ? '#16a34a' : '#003087',
                             borderRadius: 6,
                             transition: 'width 0.3s ease',
                         }}>
                    </div>
                </div>
                {allDone && (
                    <div className="mt-2 text-center" style={{ fontSize: 13, color: '#15803d', fontWeight: 600 }}>
                        <i className="bi bi-check-circle-fill me-1"></i>Tous les articles ont été prélevés — prêt pour l'expédition
                    </div>
                )}
            </div>

            {/* ── Zone scan ── */}
            {!isExpedied && (
                <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 12 }}>
                    <div className="card-body p-3">
                        <label className="form-label fw-semibold mb-2" style={{ fontSize: 13, color: '#003087' }}>
                            <i className="bi bi-upc-scan me-1"></i>Scanner un code-barre article
                        </label>
                        <div className="input-group">
                            <span className="input-group-text bg-white">
                                <i className="bi bi-upc text-primary"></i>
                            </span>
                            <input
                                ref={scanRef}
                                type="text"
                                className="form-control"
                                placeholder="Scan ou saisie manuelle — Entrée pour valider"
                                value={scanCode}
                                onChange={e => setScanCode(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleScan()}
                            />
                            <button className="btn btn-primary" onClick={() => handleScan()}>
                                <i className="bi bi-check-lg me-1"></i>Valider
                            </button>
                        </div>
                        {scanMsg && (
                            <div className={`alert alert-${scanMsg.type} py-2 mt-2 mb-0`}
                                 style={{ borderRadius: 8, fontSize: 13 }}>
                                {scanMsg.text}
                            </div>
                        )}
                        <div className="mt-2" style={{ fontSize: 11, color: '#94a3b8' }}>
                            <i className="bi bi-info-circle me-1"></i>
                            Le scan détecte automatiquement l'article par son code-barre. Utilisez "Marquer" si l'article n'a pas de code-barre.
                        </div>
                    </div>
                </div>
            )}

            {/* ── Liste articles ── */}
            <div className="card border-0 shadow-sm mb-4" style={{ borderRadius: 12, overflow: 'hidden' }}>
                <div className="px-4 py-3 d-flex align-items-center justify-content-between"
                     style={{ background: '#003087', color: '#fff' }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>
                        <i className="bi bi-list-check me-2"></i>Articles à prélever
                    </span>
                    <span className="badge px-3 py-1"
                          style={{ background: 'rgba(255,255,255,0.2)', fontSize: 12 }}>
                        {pickingList.length} article{pickingList.length > 1 ? 's' : ''}
                    </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                    <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                        <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                            <tr>
                                <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 56 }}></th>
                                <th className="py-3 text-muted fw-semibold">Article</th>
                                <th className="py-3 text-muted fw-semibold">Emplacement(s)</th>
                                <th className="py-3 text-muted fw-semibold text-center" style={{ width: 120 }}>Qté à prélever</th>
                                <th className="pe-4 py-3 text-muted fw-semibold text-center" style={{ width: 140 }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pickingList.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="text-center text-muted py-5">
                                        <i className="bi bi-inbox" style={{ fontSize: '2.5rem', display: 'block', opacity: 0.2 }}></i>
                                        <p className="mt-2">Aucun article dans cette commande</p>
                                    </td>
                                </tr>
                            ) : pickingList.map((item) => {
                                const isPicked = !!scanned[item.id_detail_commande];
                                return (
                                    <tr key={item.id_detail_commande}
                                        style={{
                                            background: isPicked ? '#f0fdf4' : undefined,
                                            borderLeft: `3px solid ${isPicked ? '#16a34a' : '#e2e8f0'}`,
                                        }}>

                                        {/* Statut icône */}
                                        <td className="ps-4 text-center">
                                            {isPicked ? (
                                                <i className="bi bi-check-circle-fill"
                                                   style={{ fontSize: 22, color: '#16a34a' }}></i>
                                            ) : (
                                                <i className="bi bi-circle"
                                                   style={{ fontSize: 22, color: '#cbd5e1' }}></i>
                                            )}
                                        </td>

                                        {/* Article */}
                                        <td>
                                            <div className="fw-semibold"
                                                 style={{ color: isPicked ? '#15803d' : '#1e293b',
                                                          textDecoration: isPicked ? 'line-through' : 'none',
                                                          opacity: isPicked ? 0.7 : 1 }}>
                                                {item.designation}
                                            </div>
                                            <div className="d-flex gap-2 mt-1 flex-wrap">
                                                {item.code_barre && (
                                                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#64748b' }}>
                                                        <i className="bi bi-upc me-1"></i>{item.code_barre}
                                                    </span>
                                                )}
                                                {item.client_nom && item.client_nom !== '—' && (
                                                    <span className="badge"
                                                          style={{ background: '#e8f0fe', color: '#003087', fontSize: 10 }}>
                                                        <i className="bi bi-person me-1"></i>{item.client_nom}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Emplacement(s) */}
                                        <td>
                                            {item.emplacements.length === 0 ? (
                                                <span className="badge"
                                                      style={{ background: '#fef2f2', color: '#dc2626', fontSize: 11 }}>
                                                    <i className="bi bi-exclamation-triangle me-1"></i>Stock insuffisant
                                                </span>
                                            ) : (
                                                <div className="d-flex flex-column gap-1">
                                                    {item.emplacements.map(e => (
                                                        <div key={e.id_stock}
                                                             className="d-flex align-items-center gap-2">
                                                            <span className="badge"
                                                                  style={{ background: '#f0f9ff', color: '#0369a1',
                                                                           fontSize: 11, fontFamily: 'monospace',
                                                                           fontWeight: 700 }}>
                                                                <i className="bi bi-geo-alt me-1"></i>{e.code_emplacement}
                                                            </span>
                                                            {e.zone && (
                                                                <span style={{ fontSize: 11, color: '#94a3b8',
                                                                               textTransform: 'capitalize' }}>
                                                                    {e.zone}
                                                                </span>
                                                            )}
                                                            <span style={{ fontSize: 11, color: '#64748b' }}>
                                                                dispo : <strong>{e.quantite_dispo}</strong>
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </td>

                                        {/* Quantité */}
                                        <td className="text-center">
                                            <span style={{ fontWeight: 700, fontSize: 16, color: '#003087' }}>
                                                {item.quantite}
                                            </span>
                                            {item.unite && (
                                                <span className="text-muted ms-1" style={{ fontSize: 11 }}>
                                                    {item.unite}
                                                </span>
                                            )}
                                        </td>

                                        {/* Action */}
                                        <td className="pe-4 text-center">
                                            {!isExpedied && (
                                                <button
                                                    className={`btn btn-sm fw-semibold ${isPicked ? 'btn-outline-secondary' : 'btn-outline-success'}`}
                                                    style={{ borderRadius: 8, fontSize: 12 }}
                                                    onClick={() => toggleMarquer(item.id_detail_commande)}>
                                                    {isPicked
                                                        ? <><i className="bi bi-x-circle me-1"></i>Annuler</>
                                                        : <><i className="bi bi-check2 me-1"></i>Marquer</>
                                                    }
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* ── Pied : bouton confirmer ── */}
                <div className="px-4 py-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
                     style={{ borderTop: '2px solid #e8ecf0', background: '#f8fafc' }}>
                    {isExpedied ? (
                        <span className="badge px-3 py-2"
                              style={{ background: '#dcfce7', color: '#15803d', fontSize: 13,
                                       border: '1px solid #86efac' }}>
                            <i className="bi bi-check-circle-fill me-2"></i>Commande déjà expédiée
                        </span>
                    ) : (
                        <>
                            <span className="text-muted" style={{ fontSize: 12 }}>
                                <i className="bi bi-info-circle me-1"></i>
                                Prélevez tous les articles avant de confirmer l'expédition
                            </span>
                            <button
                                className="btn btn-success fw-semibold"
                                style={{ borderRadius: 10, padding: '8px 28px' }}
                                disabled={!allDone || confirming}
                                onClick={confirmerExpedition}>
                                {confirming
                                    ? <><span className="spinner-border spinner-border-sm me-2" />Expédition en cours…</>
                                    : <><i className="bi bi-send-fill me-2"></i>Confirmer l'expédition</>
                                }
                            </button>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
