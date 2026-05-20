import { useState, useEffect } from 'react';
import api from '../services/api';
import Spinner from './Spinner';

export default function ModalMouvements({ stock, onClose }) {
    const [mouvements, setMouvements] = useState([]);
    const [loading,    setLoading]    = useState(true);

    useEffect(() => {
        if (!stock) return;
        setLoading(true);
        api.get(`/api/stock/${stock.id_stock}/mouvements`)
            .then(r => setMouvements(r.data))
            .catch(() => setMouvements([]))
            .finally(() => setLoading(false));
    }, [stock]);

    if (!stock) return null;

    const totEntree = mouvements.filter(m => m.type_mouvement === 'entree').reduce((s, m) => s + m.quantite, 0);
    const totSortie = mouvements.filter(m => m.type_mouvement === 'sortie').reduce((s, m) => s + m.quantite, 0);

    return (
        <>
            <div className="modal-backdrop fade show" style={{ zIndex: 1040 }} onClick={onClose}></div>
            <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
                    <div className="modal-content" style={{ borderRadius: 12 }}>
                        <div className="modal-header" style={{ background: '#003087', color: 'white', borderRadius: '12px 12px 0 0' }}>
                            <h5 className="modal-title" style={{ fontSize: 15 }}>
                                <i className="bi bi-clock-history me-2"></i>
                                Mouvements — {stock.designation}
                            </h5>
                            <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                        </div>

                        <div className="modal-body p-3">
                            {/* Résumé */}
                            <div className="d-flex gap-3 mb-3 flex-wrap">
                                <div className="card border-0 px-3 py-2" style={{ background: '#f0fdf4', borderRadius: 10 }}>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>Total entrées</div>
                                    <div style={{ fontSize: 20, fontWeight: 700, color: '#16a34a' }}>
                                        +{totEntree} <span style={{ fontSize: 12, fontWeight: 400 }}>{stock.unite}</span>
                                    </div>
                                </div>
                                <div className="card border-0 px-3 py-2" style={{ background: '#fff7ed', borderRadius: 10 }}>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>Total sorties</div>
                                    <div style={{ fontSize: 20, fontWeight: 700, color: '#dc2626' }}>
                                        -{totSortie} <span style={{ fontSize: 12, fontWeight: 400 }}>{stock.unite}</span>
                                    </div>
                                </div>
                                <div className="card border-0 px-3 py-2" style={{ background: '#eff6ff', borderRadius: 10 }}>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>Stock actuel</div>
                                    <div style={{ fontSize: 20, fontWeight: 700, color: '#003087' }}>
                                        {stock.stock_actuel} <span style={{ fontSize: 12, fontWeight: 400 }}>{stock.unite}</span>
                                    </div>
                                </div>
                            </div>

                            {loading ? <Spinner /> : mouvements.length === 0 ? (
                                <div className="text-center text-muted py-5">
                                    <i className="bi bi-clock-history" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                                    <p className="mt-2">Aucun mouvement enregistré</p>
                                </div>
                            ) : (
                                <div style={{ overflowX: 'auto' }}>
                                    <table className="table table-hover mb-0 align-middle" style={{ fontSize: 13 }}>
                                        <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e8ecf0' }}>
                                            <tr>
                                                <th className="ps-3 py-2 text-muted fw-semibold" style={{ width: 36 }}>#</th>
                                                <th className="py-2 text-muted fw-semibold" style={{ width: 120 }}>Date</th>
                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 90 }}>Type</th>
                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>Quantité</th>
                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>Avant</th>
                                                <th className="py-2 text-muted fw-semibold text-center" style={{ width: 80 }}>Après</th>
                                                <th className="py-2 text-muted fw-semibold" style={{ width: 120 }}>Motif</th>
                                                <th className="py-2 text-muted fw-semibold">Référence</th>
                                                <th className="pe-3 py-2 text-muted fw-semibold" style={{ width: 110 }}>Utilisateur</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {mouvements.map((m, i) => {
                                                const isEntree = m.type_mouvement === 'entree';
                                                return (
                                                    <tr key={m.id_mouvement}
                                                        style={{ borderLeft: `3px solid ${isEntree ? '#16a34a' : '#dc2626'}` }}>
                                                        <td className="ps-3 text-muted" style={{ fontSize: 11 }}>
                                                            {mouvements.length - i}
                                                        </td>
                                                        <td style={{ fontSize: 12, color: '#475569' }}>
                                                            {m.date_mouvement || '—'}
                                                        </td>
                                                        <td className="text-center">
                                                            <span className="badge px-2 py-1" style={{
                                                                background: isEntree ? '#dcfce7' : '#fee2e2',
                                                                color: isEntree ? '#15803d' : '#dc2626',
                                                                fontSize: 11
                                                            }}>
                                                                {isEntree
                                                                    ? <><i className="bi bi-arrow-down-circle me-1"></i>Entrée</>
                                                                    : <><i className="bi bi-arrow-up-circle me-1"></i>Sortie</>
                                                                }
                                                            </span>
                                                        </td>
                                                        <td className="text-center fw-bold" style={{ color: isEntree ? '#16a34a' : '#dc2626', fontSize: 14 }}>
                                                            {isEntree ? '+' : '-'}{m.quantite}
                                                        </td>
                                                        <td className="text-center text-muted">{m.stock_avant}</td>
                                                        <td className="text-center fw-semibold" style={{ color: '#003087' }}>{m.stock_apres}</td>
                                                        <td>
                                                            <span className="badge" style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                                {m.motif || '—'}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontSize: 11, color: '#64748b', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {m.reference || '—'}
                                                        </td>
                                                        <td className="pe-3" style={{ fontSize: 12 }}>
                                                            <i className="bi bi-person me-1 text-muted"></i>{m.utilisateur || '—'}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="modal-footer border-0 pt-0">
                            <button className="btn btn-outline-secondary btn-sm" onClick={onClose}>Fermer</button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
