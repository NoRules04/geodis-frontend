import { useState } from 'react';
import api from '../services/api';

export default function EditExcelModal({ attendu, onClose, onSaved }) {
    const raw = (() => {
        try { return JSON.parse(attendu.excel_data); } catch { return null; }
    })();

    const [headers,  setHeaders]  = useState(raw?.headers || []);
    const [rows,     setRows]     = useState(raw?.rows?.map(r => [...r]) || []);
    const [selected, setSelected] = useState(new Set());
    const [saving,   setSaving]   = useState(false);
    const [error,    setError]    = useState('');

    if (!raw) return (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }} onClick={onClose}>
            <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
                <div className="modal-content p-4 text-center">
                    <p className="text-muted">Aucun fichier Excel importé pour cet attendu.</p>
                    <button className="btn btn-secondary btn-sm" onClick={onClose}>Fermer</button>
                </div>
            </div>
        </div>
    );

    const allChecked  = rows.length > 0 && selected.size === rows.length;
    const someChecked = selected.size > 0 && !allChecked;

    const toggleAll = () => {
        if (allChecked) {
            setSelected(new Set());
        } else {
            setSelected(new Set(rows.map((_, i) => i)));
        }
    };

    const toggleRow = (ri) => {
        setSelected(prev => {
            const next = new Set(prev);
            next.has(ri) ? next.delete(ri) : next.add(ri);
            return next;
        });
    };

    const deleteSelected = () => {
        setRows(prev => prev.filter((_, i) => !selected.has(i)));
        setSelected(new Set());
    };

    const updateCell = (ri, ci, value) => {
        setRows(prev => {
            const next = prev.map(r => [...r]);
            next[ri][ci] = value;
            return next;
        });
    };

    const updateHeader = (ci, value) => {
        setHeaders(prev => { const h = [...prev]; h[ci] = value; return h; });
    };

    const addRow = () => setRows(prev => [...prev, Array(headers.length).fill('')]);

    const handleSave = async () => {
        setSaving(true);
        setError('');
        try {
            await api.put(`/api/attendus/${attendu.id_attendu}`, {
                excel_data: JSON.stringify({ headers, rows })
            });
            onSaved({ headers, rows });
            onClose();
        } catch {
            setError('Erreur lors de la sauvegarde.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }}
             onClick={onClose}>
            <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
                 onClick={e => e.stopPropagation()}>
                <div className="modal-content" style={{ borderRadius: 14 }}>

                    <div className="modal-header border-0">
                        <div>
                            <h6 className="modal-title fw-bold mb-0" style={{ color: '#003087' }}>
                                <i className="bi bi-table me-2" style={{ color: '#16a34a' }}></i>
                                Modifier le tableau Excel — Attendu #{attendu.id_attendu}
                            </h6>
                            <small className="text-muted">{attendu.client_nom} · {rows.length} ligne{rows.length > 1 ? 's' : ''}</small>
                        </div>
                        <button className="btn-close" onClick={onClose}></button>
                    </div>

                    <div className="modal-body p-3">
                        {error && (
                            <div className="alert alert-danger py-2 mb-3" style={{ borderRadius: 8, fontSize: 13 }}>
                                <i className="bi bi-exclamation-triangle me-1"></i>{error}
                            </div>
                        )}

                        {/* Barre d'actions sélection */}
                        <div className="d-flex align-items-center gap-2 mb-2">
                            {selected.size > 0 ? (
                                <button className="btn btn-sm btn-danger" onClick={deleteSelected}
                                        style={{ fontSize: 12 }}>
                                    <i className="bi bi-trash me-1"></i>
                                    Supprimer {selected.size} ligne{selected.size > 1 ? 's' : ''} sélectionnée{selected.size > 1 ? 's' : ''}
                                </button>
                            ) : (
                                <span className="text-muted" style={{ fontSize: 12 }}>
                                    Cochez les lignes à supprimer
                                </span>
                            )}
                        </div>

                        <div style={{ overflowX: 'auto', maxHeight: 460 }}>
                            <table className="table table-sm table-bordered mb-0" style={{ fontSize: 12 }}>
                                <thead style={{ background: '#f0fdf4', position: 'sticky', top: 0, zIndex: 1 }}>
                                    <tr>
                                        {/* Checkbox tout sélectionner */}
                                        <th style={{ width: 36, background: '#f0fdf4', textAlign: 'center', verticalAlign: 'middle' }}>
                                            <input type="checkbox"
                                                   checked={allChecked}
                                                   ref={el => { if (el) el.indeterminate = someChecked; }}
                                                   onChange={toggleAll}
                                                   style={{ cursor: 'pointer' }} />
                                        </th>
                                        <th style={{ width: 32, background: '#f0fdf4', color: '#888', fontSize: 11 }}>#</th>
                                        {headers.map((h, ci) => (
                                            <th key={ci} style={{ minWidth: 110, background: '#f0fdf4', padding: '4px 4px' }}>
                                                <input
                                                    value={h}
                                                    onChange={e => updateHeader(ci, e.target.value)}
                                                    className="form-control form-control-sm"
                                                    style={{ fontSize: 11, fontWeight: 600, border: '1px solid #86efac', padding: '2px 6px' }}
                                                />
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row, ri) => {
                                        const isSelected = selected.has(ri);
                                        return (
                                            <tr key={ri} style={{ background: isSelected ? '#fef2f2' : undefined }}>
                                                <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                                    <input type="checkbox"
                                                           checked={isSelected}
                                                           onChange={() => toggleRow(ri)}
                                                           style={{ cursor: 'pointer' }} />
                                                </td>
                                                <td className="text-muted text-center" style={{ verticalAlign: 'middle' }}>
                                                    {ri + 1}
                                                </td>
                                                {headers.map((_, ci) => (
                                                    <td key={ci} style={{ padding: '3px 4px' }}>
                                                        <input
                                                            value={row[ci] !== undefined && row[ci] !== null ? String(row[ci]) : ''}
                                                            onChange={e => updateCell(ri, ci, e.target.value)}
                                                            className="form-control form-control-sm"
                                                            style={{
                                                                fontSize: 12, padding: '2px 6px',
                                                                border: `1px solid ${isSelected ? '#fca5a5' : '#e2e8f0'}`
                                                            }}
                                                        />
                                                    </td>
                                                ))}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <button className="btn btn-sm btn-outline-success mt-2"
                                onClick={addRow} style={{ fontSize: 12 }}>
                            <i className="bi bi-plus-circle me-1"></i>Ajouter une ligne
                        </button>
                    </div>

                    <div className="modal-footer border-0">
                        <button className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                            Annuler
                        </button>
                        <button className="btn btn-success btn-sm" onClick={handleSave} disabled={saving}>
                            {saving
                                ? <><span className="spinner-border spinner-border-sm me-1"></span>Sauvegarde...</>
                                : <><i className="bi bi-check-circle me-1"></i>Enregistrer les modifications</>
                            }
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
