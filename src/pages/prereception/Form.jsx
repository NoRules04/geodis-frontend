import { useEffect, useState } from 'react';
import { useNavigate, Link, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';
import ImportArticlesExcel from '../../components/ImportArticlesExcel';

const EMPTY_DETAIL = {
    id_article: '', quantite: 1, prix_unitaire: 0,
    date_fabrication: '', date_expiration: ''
};
export default function ReceptionForm() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { flash } = useFlash();
    const { id } = useParams();
    const location = useLocation();
    const initialAttendu = location.state?.attendu || null;
    const isEditing = Boolean(id);

    const [clients, setClients] = useState([]);
    const [entrepots, setEntrepots] = useState([]);
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [importedRows, setImportedRows]       = useState([]); // preview brut Excel

    const [form, setForm] = useState({
        // Informations générales
        id_client: '', id_entrepot: '', date_attendue: '',
        // Informations dossier
        num_dossier: '', dossier: '', titre: '', rubrique: '',
        escale: '', num_facture: '',
        date_sortie_magasin: '', date_entree_entrepot: '',
        // Quantités
        total_colis: 0, total_pieces: 0,
        total_colis_manquants: 0, total_pieces_manquants: 0
    });

    const [details, setDetails] = useState([
        { id_article: '', quantite: 1, prix_unitaire: 0,
          date_fabrication: '', date_expiration: '' }
    ]);

    useEffect(() => {
        const fillForm = (attente, clientList = [], entrepotList = []) => {
            const clientId = attente.id_client != null
                ? String(attente.id_client)
                : (attente.client_nom
                    ? String(clientList.find((c) => c.nom === attente.client_nom)?.id_client || '')
                    : '');

            const entrepotId = attente.id_entrepot != null
                ? String(attente.id_entrepot)
                : (attente.entrepot_nom
                    ? String(entrepotList.find((e) => e.nom === attente.entrepot_nom)?.id_entrepot || '')
                    : '');

            setForm({
                id_client: clientId,
                id_entrepot: entrepotId,
                date_attendue: attente.date_attendue || '',
                num_dossier: attente.num_dossier || '',
                dossier: attente.dossier || '',
                titre: attente.titre || '',
                rubrique: attente.rubrique || '',
                escale: attente.escale || '',
                num_facture: attente.num_facture || '',
                date_sortie_magasin: attente.date_sortie_magasin || '',
                date_entree_entrepot: attente.date_entree_entrepot || '',
                total_colis: attente.total_colis ?? 0,
                total_pieces: attente.total_pieces ?? 0,
                total_colis_manquants: attente.total_colis_manquants ?? 0,
                total_pieces_manquants: attente.total_pieces_manquants ?? 0,
                statut: attente.statut || ''
            });

            setDetails((attente.details && attente.details.length > 0)
                ? attente.details.map((d) => ({
                    id_article: d.id_article || '',
                    quantite: d.quantite || 1,
                    prix_unitaire: d.prix_unitaire || 0,
                    date_fabrication: d.date_fabrication || '',
                    date_expiration: d.date_expiration || ''
                }))
                : [EMPTY_DETAIL]
            );

            if (attente.excel_data) {
                try { setImportedRows(JSON.parse(attente.excel_data)); } catch { /* ignore */ }
            }
        };

        const fetchData = async () => {
            try {
                const [c, e, a] = await Promise.all([
                    api.get('/api/clients'),
                    api.get('/api/entrepots'),
                    api.get('/api/articles')
                ]);

                setClients(c.data);
                setEntrepots(e.data);
                setArticles(a.data);

                if (id) {
                    if (initialAttendu) {
                        fillForm(initialAttendu, c.data, e.data);
                    }

                    try {
                        const attenteResp = await api.get(`/api/attendus/${id}`);
                        fillForm(attenteResp.data, c.data, e.data);
                    } catch (err) {
                        if (!initialAttendu) {
                            throw err;
                        }
                    }
                }
            } catch (err) {
                console.error('Erreur réception :', err);
                flash('danger', 'Erreur de chargement.');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, initialAttendu]);

    const ajouterLigne = () =>
        setDetails([...details, {
            id_article: '', quantite: 1, prix_unitaire: 0,
            date_fabrication: '', date_expiration: ''
        }]);

    const supprimerLigne = (i) =>
        setDetails(details.filter((_, idx) => idx !== i));

    const updateDetail = (i, field, value) => {
        const next = [...details];
        next[i][field] = value;
        setDetails(next);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                ...form,
                id_client: parseInt(form.id_client),
                id_entrepot: parseInt(form.id_entrepot),
                total_colis: parseInt(form.total_colis || 0),
                total_pieces: parseInt(form.total_pieces || 0),
                total_colis_manquants: parseInt(form.total_colis_manquants || 0),
                total_pieces_manquants: parseInt(form.total_pieces_manquants || 0),
                details: details
                    .filter((d) => d.id_article)
                    .map((d) => ({
                        id_article: parseInt(d.id_article),
                        quantite: parseInt(d.quantite || 0),
                        prix_unitaire: parseFloat(d.prix_unitaire || 0),
                        date_fabrication: d.date_fabrication || null,
                        date_expiration: d.date_expiration || null
                    })),
                excel_data: importedRows?.rows?.length > 0
                    ? JSON.stringify(importedRows)
                    : null,
            };

            if (isEditing) {
                await api.put(`/api/attendus/${id}`, payload);
                flash('success', t('reception.updateSuccess'));
            } else {
                await api.post('/api/attendus', payload);
                flash('success', t('reception.updateSuccess')); // Assuming similar key
            }

            navigate('/reception');
        } catch (err) {
            console.error('Erreur update attendu :', err.response?.data || err.message || err);
            flash('danger', err.response?.data?.error || (isEditing ? t('reception.updateError') : t('clientForm.saveError')));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm(t('reception.deleteConfirm'))) return;
        setSaving(true);
        try {
            await api.delete(`/api/attendus/${id}`);
            flash('success', t('reception.deletedSuccess'));
            navigate('/reception');
        } catch (err) {
            flash('danger', err.response?.data?.error || t('common.errorLoading'));
        } finally {
            setSaving(false);
        }
    };

    const handleArticlesImported = (rows, rawRows, headers) => {
        setDetails(rows
            .filter(r => r.id_article)
            .map(r => ({
                id_article:       r.id_article,
                quantite:         r.quantite,
                prix_unitaire:    r.prix_unitaire,
                date_fabrication: r.date_fabrication || '',
                date_expiration:  r.date_expiration  || '',
            }))
        );
        setImportedRows({ rows: rawRows, headers });
        flash('success', `${rows.length} ligne${rows.length > 1 ? 's' : ''} importée${rows.length > 1 ? 's' : ''} depuis Excel`);
    };

    if (loading) return <Spinner />;

    return (
        <>
        {showImportModal && (
            <ImportArticlesExcel
                articles={articles}
                onImport={handleArticlesImported}
                onClose={() => setShowImportModal(false)}
            />
        )}
        <div className="card" style={{ maxWidth: 1100, borderRadius: 12 }}>
            <div className="card-body p-4">
                <h5 className="mb-4" style={{ color: '#003087' }}>
                    {isEditing ? t('reception.editExpected') : t('reception.createExpected')}
                </h5>
                <form onSubmit={handleSubmit}>
                    {/* INFORMATIONS GÉNÉRALES */}
                    <h6 className="mb-3" style={{ color: '#003087' }}>
                        <i className="bi bi-info-circle"></i> {t('reception.generalInfo')}
                    </h6>
                    <div className="row mb-3">
                        <div className="col-md-4">
                            <label className="form-label">{t('reception.client')} <span className="text-danger">*</span></label>
                            <select value={form.id_client}
                                    onChange={(e) => setForm({ ...form, id_client: e.target.value })}
                                    className="form-select" required>
                                <option value="">-- {t('common.select')} --</option>
                                {clients.map((c) => (
                                    <option key={c.id_client} value={String(c.id_client)}>{c.nom}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-4">
                            <label className="form-label">{t('reception.warehouse')} <span className="text-danger">*</span></label>
                            <select value={form.id_entrepot}
                                    onChange={(e) => setForm({ ...form, id_entrepot: e.target.value })}
                                    className="form-select" required>
                                <option value="">-- {t('common.select')} --</option>
                                {entrepots.map((e) => (
                                    <option key={e.id_entrepot} value={String(e.id_entrepot)}>{e.nom}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-4">
                            <label className="form-label">{t('reception.expectedDate')} <span className="text-danger">*</span></label>
                            <input type="date" value={form.date_attendue}
                                   onChange={(e) => setForm({ ...form, date_attendue: e.target.value })}
                                   className="form-control" required />
                        </div>
                    </div>

                    <hr style={{ opacity: 0.1 }} />

                    {/* INFORMATIONS DOSSIER */}
                    <h6 className="mb-3" style={{ color: '#003087' }}>
                        <i className="bi bi-folder"></i> {t('reception.fileInfo')}
                    </h6>
                    <div className="row mb-3">
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.fileNumber')}</label>
                            <input type="text" value={form.num_dossier}
                                   readOnly
                                   className="form-control"
                                   placeholder={t('reception.autoGenerated')}
                                   style={{ background: '#f0fdf4', color: '#15803d', fontWeight: 600, cursor: 'default' }} />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.file')}</label>
                            <input type="text" value={form.dossier}
                                   onChange={(e) => setForm({ ...form, dossier: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.importTitle')}</label>
                            <input type="text" value={form.titre}
                                   onChange={(e) => setForm({ ...form, titre: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.category')}</label>
                            <input type="text" value={form.rubrique}
                                   onChange={(e) => setForm({ ...form, rubrique: e.target.value })}
                                   className="form-control" />
                        </div>
                    </div>
                    <div className="row mb-3">
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.port')}</label>
                            <input type="text" value={form.escale}
                                   onChange={(e) => setForm({ ...form, escale: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.supplierInvoice')}</label>
                            <input type="text" value={form.num_facture}
                                   onChange={(e) => setForm({ ...form, num_facture: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.warehouseExitDate')}</label>
                            <input type="date" value={form.date_sortie_magasin}
                                   onChange={(e) => setForm({ ...form, date_sortie_magasin: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-3">
                            <label className="form-label">{t('reception.warehouseEntryDate')}</label>
                            <input type="date" value={form.date_entree_entrepot}
                                   onChange={(e) => setForm({ ...form, date_entree_entrepot: e.target.value })}
                                   className="form-control" />
                        </div>
                    </div>

                    <hr style={{ opacity: 0.1 }} />

                    {/* QUANTITÉS */}
                    <h6 className="mb-3" style={{ color: '#003087' }}>
                        <i className="bi bi-boxes"></i> {t('reception.quantities')}
                    </h6>
                    <div className="row mb-3">
                        <div className="col-md-4">
                            <label className="form-label">{t('reception.totalPackages')}</label>
                            <input type="number" min="0" value={form.total_colis}
                                   onChange={(e) => setForm({ ...form, total_colis: e.target.value })}
                                   className="form-control" />
                        </div>
                        <div className="col-md-4">
                            <label className="form-label">{t('reception.totalPieces')}</label>
                            <input type="number" min="0" value={form.total_pieces}
                                   onChange={(e) => setForm({ ...form, total_pieces: e.target.value })}
                                   className="form-control" />
                        </div>
                    </div>

                    <hr style={{ opacity: 0.1 }} />

                    {/* ARTICLES DEPUIS EXCEL */}
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <h6 className="mb-0" style={{ color: '#003087' }}>
                            <i className="bi bi-file-earmark-excel me-1" style={{ color: '#16a34a' }}></i>
                            {t('reception.importExcel')}
                        </h6>
                        <button type="button"
                                onClick={() => setShowImportModal(true)}
                                className="btn btn-sm d-flex align-items-center gap-2"
                                style={{ background: '#0ea5e9', color: '#fff', border: 'none', borderRadius: 8 }}>
                            <i className="bi bi-upload"></i>
                            {importedRows?.rows?.length > 0 ? t('reception.replaceExcel') : t('reception.importExcelBtn')}
                        </button>
                    </div>

                    {/* Tableau brut du fichier importé */}
                    {importedRows?.rows?.length > 0 ? (
                        <div className="card border-0 mb-4" style={{ background: '#f8fafc', borderRadius: 10 }}>
                            <div className="card-body p-3">
                                <div className="d-flex align-items-center gap-2 mb-2">
                                    <i className="bi bi-check-circle-fill text-success"></i>
                                    <span style={{ fontSize: 13, fontWeight: 500 }}>
                                        {importedRows.rows.length} ligne{importedRows.rows.length > 1 ? 's' : ''} importée{importedRows.rows.length > 1 ? 's' : ''}
                                    </span>
                                </div>
                                <div style={{ overflowX: 'auto', maxHeight: 250 }}>
                                    <table className="table table-sm table-bordered mb-0" style={{ fontSize: 12 }}>
                                        <thead style={{ background: '#e8ecf0', position: 'sticky', top: 0 }}>
                                            <tr>
                                                {importedRows.headers.map((h, i) => (
                                                    <th key={i} style={{ whiteSpace: 'nowrap' }}>{h || `Col ${i+1}`}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {importedRows.rows.map((row, ri) => (
                                                <tr key={ri}>
                                                    {importedRows.headers.map((_, ci) => (
                                                        <td key={ci} style={{ whiteSpace: 'nowrap', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {row[ci] !== '' && row[ci] != null ? String(row[ci]) : <span className="text-muted">—</span>}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center text-muted py-4 mb-3"
                             style={{ border: '2px dashed #e2e8f0', borderRadius: 10, fontSize: 13 }}>
                            <i className="bi bi-file-earmark-excel" style={{ fontSize: 32, opacity: 0.3, display: 'block', marginBottom: 8 }}></i>
                            {t('reception.noExcel')}
                        </div>
                    )}

                    <div className="d-flex gap-2 mt-4">
                        <button type="submit" className={`btn ${isEditing ? 'btn-success' : 'btn-primary'}`} disabled={saving}>
                            <i className={`bi ${isEditing ? 'bi-pencil-square' : 'bi-check-circle'}`}></i>{' '}
                            {saving
                                ? (isEditing ? t('common.saving') : t('common.creating'))
                                : (isEditing ? t('reception.updateExpected') : t('reception.createExpected'))
                            }
                        </button>
                        {isEditing && (
                            <button type="button" className="btn btn-danger" disabled={saving} onClick={handleDelete}>
                                <i className="bi bi-trash"></i>{' '}{t('reception.deleteExpected')}
                            </button>
                        )}
                        <Link to="/reception" className="btn btn-outline-secondary">{t('common.cancel')}</Link>
                    </div>
                </form>
            </div>
        </div>
        </>
    );
}
