import { useState } from 'react';
import * as XLSX from 'xlsx';
import api from '../services/api';

const CHAMPS_AFFICHES = [
    { key: 'client',               label: 'Client',              obligatoire: true  },
    { key: 'entrepot',             label: 'Entrepôt',            obligatoire: true  },
    { key: 'date_attendue',        label: 'Date attendue',       obligatoire: true  },
    { key: 'num_dossier',          label: 'N° Dossier',          obligatoire: false },
    { key: 'titre',                label: 'Titre',               obligatoire: false },
    { key: 'num_facture',          label: 'N° Facture',          obligatoire: false },
    { key: 'total_colis',          label: 'Total colis',         obligatoire: false },
    { key: 'total_pieces',         label: 'Total pièces',        obligatoire: false },
    { key: 'code_barre',           label: 'Code barre',          obligatoire: false },
    { key: 'designation',          label: 'Désignation article', obligatoire: false },
    { key: 'quantite',             label: 'Quantité',            obligatoire: false },
    { key: 'date_expiration',      label: 'Date expiration',     obligatoire: false },
];

export default function ImportExcelModal({ onClose, onSuccess }) {
    const [step, setStep]           = useState('select');
    const [file, setFile]           = useState(null);
    const [preview, setPreview]     = useState(null);
    const [loading, setLoading]     = useState(false);
    const [importing, setImporting] = useState(false);
    const [result, setResult]       = useState(null);
    const [error, setError]         = useState(null);

    const handleFileChange = async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setFile(f);
        setError(null);
        setLoading(true);

        try {
            // Lecture locale rapide pour savoir si le fichier est valide
            const buf    = await f.arrayBuffer();
            const wb     = XLSX.read(buf, { type: 'array', cellDates: true });
            const ws     = wb.Sheets[wb.SheetNames[0]];
            const jsRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

            if (!jsRows || jsRows.length < 2) {
                setError('Le fichier est vide ou ne contient pas de données.');
                setLoading(false);
                return;
            }

            // Envoi au backend pour détection + aperçu
            const formData = new FormData();
            formData.append('excel_file', f);
            const resp = await api.post('/api/attendus/preview-excel', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setPreview(resp.data);
            setStep('preview');
        } catch (err) {
            setError(err.response?.data?.error || 'Erreur lors de la lecture du fichier.');
        } finally {
            setLoading(false);
        }
    };

    const handleImport = async () => {
        if (!file) return;
        setImporting(true);
        setError(null);
        const formData = new FormData();
        formData.append('excel_file', file);
        try {
            const resp = await api.post('/api/attendus/importer', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setResult(resp.data);
            setStep('done');
        } catch (err) {
            const d = err.response?.data;
            if (d?.colonnes_manquantes) {
                setError(
                    `Colonnes obligatoires introuvables :\n• ${d.colonnes_manquantes.join('\n• ')}\n\n` +
                    `Colonnes trouvées dans le fichier :\n${(d.colonnes_detectees || []).join(', ')}`
                );
            } else {
                setError(d?.error || 'Erreur lors de l\'import.');
            }
        } finally {
            setImporting(false);
        }
    };

    const handleDone = () => {
        if (result) onSuccess(result);
        onClose();
    };

    const obligatoiresTrouvees = preview
        ? CHAMPS_AFFICHES.filter(c => c.obligatoire).every(c => preview.mapping[c.key]?.found)
        : false;

    return (
        <div className="modal d-block" tabIndex="-1" style={{ background: 'rgba(0,0,0,0.5)' }}>
            <div className="modal-dialog modal-xl modal-dialog-scrollable">
                <div className="modal-content" style={{ borderRadius: 14 }}>

                    {/* Header */}
                    <div className="modal-header">
                        <div>
                            <h5 className="modal-title mb-0" style={{ color: '#003087' }}>
                                <i className="bi bi-file-earmark-excel me-2" style={{ color: '#16a34a' }} />
                                Import Excel — Attendus
                            </h5>
                            <small className="text-muted">
                                Le fichier est analysé automatiquement à partir des en-têtes de la 1ère ligne.
                            </small>
                        </div>
                        <button type="button" className="btn-close" onClick={onClose} disabled={importing} />
                    </div>

                    <div className="modal-body p-4">

                        {/* ── Sélection du fichier ── */}
                        <div className="mb-4">
                            <label className="form-label fw-semibold">Fichier Excel (.xlsx)</label>
                            <div className="d-flex gap-2 align-items-center">
                                <input
                                    type="file"
                                    accept=".xlsx,.xls"
                                    onChange={handleFileChange}
                                    className="form-control"
                                    disabled={loading || importing}
                                />
                                {loading && <span className="spinner-border spinner-border-sm text-primary" />}
                            </div>
                            {file && !loading && (
                                <small className="text-muted mt-1 d-block">
                                    <i className="bi bi-file-earmark-check text-success me-1" />
                                    {file.name} — {(file.size / 1024).toFixed(1)} Ko
                                    {preview && ` — ${preview.total_lignes} ligne${preview.total_lignes > 1 ? 's' : ''} de données`}
                                </small>
                            )}
                        </div>

                        {/* ── Erreur ── */}
                        {error && (
                            <div className="alert alert-danger" style={{ borderRadius: 10, whiteSpace: 'pre-line' }}>
                                <i className="bi bi-exclamation-triangle-fill me-2" />
                                {error}
                            </div>
                        )}

                        {/* ── Aperçu de la détection ── */}
                        {step === 'preview' && preview && (
                            <>
                                {/* Colonnes détectées */}
                                <div className="mb-4">
                                    <h6 className="fw-semibold mb-3" style={{ color: '#003087' }}>
                                        <i className="bi bi-search me-1" /> Colonnes détectées automatiquement
                                    </h6>
                                    <div className="row g-2">
                                        {CHAMPS_AFFICHES.map(({ key, label, obligatoire }) => {
                                            const info = preview.mapping[key];
                                            const found = info?.found;
                                            return (
                                                <div key={key} className="col-md-3 col-6">
                                                    <div className="d-flex align-items-start gap-2 p-2 rounded" style={{
                                                        background: found ? '#f0fdf4' : obligatoire ? '#fef2f2' : '#f8f9fa',
                                                        border: `1px solid ${found ? '#bbf7d0' : obligatoire ? '#fecaca' : '#e2e8f0'}`,
                                                        fontSize: 12,
                                                    }}>
                                                        <i className={`bi ${found ? 'bi-check-circle-fill' : obligatoire ? 'bi-x-circle-fill' : 'bi-dash-circle'} mt-1`}
                                                           style={{ color: found ? '#16a34a' : obligatoire ? '#dc2626' : '#94a3b8', flexShrink: 0 }} />
                                                        <div>
                                                            <div className="fw-semibold" style={{ color: '#334155' }}>
                                                                {label}{obligatoire && <span className="text-danger ms-1">*</span>}
                                                            </div>
                                                            <div style={{ fontSize: 11, color: found ? '#15803d' : obligatoire ? '#dc2626' : '#94a3b8' }}>
                                                                {found ? `→ "${info.col_name}"` : obligatoire ? 'Manquante !' : 'Non trouvée'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Aide si colonnes obligatoires manquantes */}
                                    {!obligatoiresTrouvees && (
                                        <div className="alert alert-warning mt-3" style={{ borderRadius: 10, fontSize: 13 }}>
                                            <strong><i className="bi bi-lightbulb me-1" />Colonnes obligatoires manquantes.</strong>
                                            {' '}Assurez-vous que votre fichier contient une colonne pour :{' '}
                                            <strong>Client</strong> (ou "Nom client", "Raison sociale"),{' '}
                                            <strong>Entrepôt</strong> (ou "Depot", "Warehouse"),{' '}
                                            <strong>Date attendue</strong> (ou "Date", "ETA").
                                            <div className="mt-1 text-muted">
                                                Colonnes trouvées dans votre fichier : {(preview.headers || []).filter(Boolean).join(', ')}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Aperçu des données */}
                                {preview.preview?.length > 0 && (
                                    <div>
                                        <h6 className="fw-semibold mb-2" style={{ color: '#003087' }}>
                                            <i className="bi bi-table me-1" /> Aperçu des données (5 premières lignes)
                                        </h6>
                                        <div style={{ overflowX: 'auto' }}>
                                            <table className="table table-sm table-bordered mb-1" style={{ fontSize: 11 }}>
                                                <thead style={{ background: '#f8fafc' }}>
                                                    <tr>
                                                        {preview.headers.map((h, i) => (
                                                            <th key={i} className="text-muted fw-semibold" style={{ whiteSpace: 'nowrap', minWidth: 80 }}>
                                                                {h || `Col ${i + 1}`}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {preview.preview.map((row, ri) => (
                                                        <tr key={ri}>
                                                            {row.map((cell, ci) => (
                                                                <td key={ci} title={cell}
                                                                    style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                    {cell !== '' && cell != null
                                                                        ? cell
                                                                        : <span className="text-muted">—</span>
                                                                    }
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        {preview.total_lignes > 5 && (
                                            <small className="text-muted">
                                                … et {preview.total_lignes - 5} autre{preview.total_lignes - 5 > 1 ? 's' : ''} ligne{preview.total_lignes - 5 > 1 ? 's' : ''}
                                            </small>
                                        )}
                                    </div>
                                )}
                            </>
                        )}

                        {/* ── Résultat ── */}
                        {step === 'done' && result && (
                            <div>
                                {/* Succès total ou partiel */}
                                {result.created_attendus > 0 && (
                                    <div className="alert alert-success d-flex align-items-center gap-3" style={{ borderRadius: 12 }}>
                                        <i className="bi bi-check-circle-fill fs-2 text-success" />
                                        <div>
                                            <div className="fw-semibold fs-6">Import terminé !</div>
                                            <div className="mt-1">
                                                <span className="badge bg-success me-2">
                                                    {result.created_attendus} attendu{result.created_attendus > 1 ? 's' : ''} créé{result.created_attendus > 1 ? 's' : ''}
                                                </span>
                                                <span className="badge bg-primary">
                                                    {result.lignes_importees} ligne{result.lignes_importees > 1 ? 's' : ''} importée{result.lignes_importees > 1 ? 's' : ''}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Échec total : 0 attendus créés */}
                                {result.created_attendus === 0 && (
                                    <div className="alert alert-danger" style={{ borderRadius: 12 }}>
                                        <i className="bi bi-x-circle-fill me-2" />
                                        <strong>Aucun attendu n'a pu être créé.</strong>
                                        <div className="mt-1" style={{ fontSize: 13 }}>
                                            Vérifiez les raisons ci-dessous et corrigez votre fichier Excel.
                                        </div>
                                    </div>
                                )}

                                {/* Avertissements / raisons d'échec */}
                                {result.avertissements?.length > 0 && (
                                    <div className="alert alert-warning mt-2" style={{ borderRadius: 10 }}>
                                        <strong>
                                            <i className="bi bi-exclamation-triangle me-1" />
                                            {result.created_attendus === 0
                                                ? `Raisons d'échec (${result.avertissements.length}) :`
                                                : `Avertissements (${result.avertissements.length}) :`
                                            }
                                        </strong>
                                        <div style={{ maxHeight: 300, overflowY: 'auto', marginTop: 8 }}>
                                            <ul className="mb-0" style={{ fontSize: 12 }}>
                                                {result.avertissements.map((w, i) => (
                                                    <li key={i} className="mb-1">{w}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                    </div>

                    {/* Footer */}
                    <div className="modal-footer">
                        {step !== 'done' && (
                            <button className="btn btn-outline-secondary" onClick={onClose} disabled={importing}>
                                Annuler
                            </button>
                        )}
                        {step === 'preview' && (
                            <button
                                className="btn btn-primary d-flex align-items-center gap-2"
                                onClick={handleImport}
                                disabled={!obligatoiresTrouvees || importing}
                                style={{ borderRadius: 8 }}
                            >
                                {importing
                                    ? <><span className="spinner-border spinner-border-sm" /> Import en cours…</>
                                    : <><i className="bi bi-cloud-upload" /> Importer {preview?.total_lignes} ligne{preview?.total_lignes > 1 ? 's' : ''}</>
                                }
                            </button>
                        )}
                        {step === 'done' && (
                            <button className="btn btn-success" onClick={handleDone}>
                                <i className="bi bi-check2 me-1" /> Fermer
                            </button>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
