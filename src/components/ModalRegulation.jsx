import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import { useFlash } from '../context/FlashContext';

/**
 * Modale de régulation du stock.
 *
 * Props :
 *   - show         : bool  — afficher ou non
 *   - onClose      : ()    — fermer
 *   - stockData    : { id_stock, designation, quantite, ... }  — stock à réguler
 *   - onSuccess    : ()    — callback après succès
 */
export default function ModalRegulation({ show, onClose, stockData, onSuccess }) {
    const { t } = useTranslation();
    const { flash } = useFlash();
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        regule: '',
        motif: 'Inventaire',
        justification: '',
        num_ligne: '',
        poids_carton: ''
    });

    useEffect(() => {
        if (show) {
            setForm({
                regule: '',
                motif: 'Inventaire',
                justification: '',
                num_ligne: '',
                poids_carton: ''
            });
        }
    }, [show, stockData]);

    if (!show || !stockData) return null;

    const regule = parseInt(form.regule || 0);
    const nouvelleQte = stockData.quantite + regule;
    const isNegative = nouvelleQte < 0;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!form.regule || regule === 0) {
            flash('danger', t('regulation.zeroQuantityError'));
            return;
        }
        if (!form.motif) {
            flash('danger', t('regulation.reasonRequired'));
            return;
        }
        if (isNegative) {
            flash('danger', t('regulation.negativeError', { quantity: nouvelleQte }));
            return;
        }

        setSaving(true);
        try {
            const payload = {
                regule: regule,
                motif: form.motif,
                justification: form.justification,
                num_ligne: form.num_ligne ? parseInt(form.num_ligne) : null,
                poids_carton: form.poids_carton ? parseFloat(form.poids_carton) : null
            };

            await api.post(`/api/stock/${stockData.id_stock}/reguler`, payload);
            flash('success', `${t('regulation.title')} : ${stockData.quantite} → ${nouvelleQte}`);
            onSuccess && onSuccess();
            onClose();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('regulation.submitError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}></div>
            <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                <div className="modal-dialog modal-lg modal-dialog-centered">
                    <div className="modal-content" style={{ borderRadius: 12 }}>
                        <div className="modal-header" style={{ background: '#003087', color: 'white', borderRadius: '12px 12px 0 0' }}>
                            <h5 className="modal-title">
                                <i className="bi bi-gear-wide-connected"></i>{' '}
                                {t('regulation.title')}
                            </h5>
                            <button type="button"
                                    className="btn-close btn-close-white"
                                    onClick={onClose}
                                    disabled={saving}></button>
                        </div>
                        <div className="modal-body p-4">
                            <div className="alert alert-light p-3 mb-3" style={{ borderRadius: 10 }}>
                                <div className="d-flex justify-content-between align-items-center">
                                    <div>
                                        <div style={{ fontSize: 13, color: '#888' }}>{t('regulation.article')}</div>
                                        <div style={{ fontWeight: 600, fontSize: 16, color: '#003087' }}>
                                            {stockData.designation}
                                        </div>
                                    </div>
                                    <div className="text-end">
                                        <div style={{ fontSize: 13, color: '#888' }}>{t('regulation.currentStock')}</div>
                                        <div style={{ fontWeight: 600, fontSize: 24, color: '#003087' }}>
                                            {stockData.quantite}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit}>
                                <div className="row g-3 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label">
                                            {t('regulation.adjustment')} <span className="text-danger">*</span>
                                        </label>
                                        <input type="number"
                                               value={form.regule}
                                               onChange={(e) => setForm({ ...form, regule: e.target.value })}
                                               className="form-control form-control-lg"
                                               placeholder={t('regulation.adjustmentPlaceholder')}
                                               required />
                                        <small className="text-muted">
                                            {t('regulation.adjustmentHint')}
                                        </small>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label">{t('regulation.newQuantity')}</label>
                                        <div className={`form-control form-control-lg text-center ${isNegative ? 'text-danger' : ''}`}
                                             style={{
                                                 background: isNegative ? '#f8d7da' : '#d1e7dd',
                                                 fontWeight: 600,
                                                 fontSize: 22,
                                                 color: isNegative ? '#842029' : '#0f5132'
                                             }}>
                                            {nouvelleQte}
                                        </div>
                                        {isNegative && (
                                            <small className="text-danger">{t('regulation.negativeQuantity')}</small>
                                        )}
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label">
                                        {t('regulation.reason')} <span className="text-danger">*</span>
                                    </label>
                                    <select value={form.motif}
                                            onChange={(e) => setForm({ ...form, motif: e.target.value })}
                                            className="form-select"
                                            required>
                                        <option value="Inventaire">{t('regulation.reasonPhysicalInventory')}</option>
                                        <option value="Casse">{t('regulation.reasonBreakage')}</option>
                                        <option value="Vol">{t('regulation.reasonTheft')}</option>
                                        <option value="Erreur de saisie">{t('regulation.reasonDataEntry')}</option>
                                        <option value="Autre">{t('regulation.reasonOther')}</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label">{t('regulation.justification')}</label>
                                    <textarea value={form.justification}
                                              onChange={(e) => setForm({ ...form, justification: e.target.value })}
                                              className="form-control"
                                              rows="3"
                                              placeholder={t('regulation.justificationPlaceholder')}></textarea>
                                </div>

                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label">{t('regulation.lineNumber')}</label>
                                        <input type="number"
                                               value={form.num_ligne}
                                               onChange={(e) => setForm({ ...form, num_ligne: e.target.value })}
                                               className="form-control"
                                               placeholder={t('regulation.optional')} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label">{t('regulation.cartonWeight')}</label>
                                        <input type="number"
                                               step="0.01"
                                               value={form.poids_carton}
                                               onChange={(e) => setForm({ ...form, poids_carton: e.target.value })}
                                               className="form-control"
                                               placeholder={t('regulation.optional')} />
                                    </div>
                                </div>

                                <div className="alert alert-info mt-3 p-2" style={{ fontSize: 12 }}>
                                    <i className="bi bi-info-circle"></i>{' '}
                                    {t('regulation.traceInfo')}
                                </div>
                            </form>
                        </div>
                        <div className="modal-footer">
                            <button type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={onClose}
                                    disabled={saving}>
                                {t('common.cancel')}
                            </button>
                            <button type="button"
                                    className="btn btn-primary"
                                    onClick={handleSubmit}
                                    disabled={saving || isNegative}>
                                {saving ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        {t('regulation.saving')}
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-check-circle"></i>{' '}
                                        {t('regulation.save')}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
