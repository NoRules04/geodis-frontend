import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import ContactsTable from '../../components/ContactsTable';
import Spinner from '../../components/Spinner';

export default function ClientForm() {
    const { t } = useTranslation();
    const { id } = useParams();
    const navigate = useNavigate();
    const { flash } = useFlash();
    const isEdit = Boolean(id);

    const [form, setForm] = useState({
        nom: '',
        adresse: '',
        adresse_livraison: '',
        pays: 'Tunisie',
        code_postal: '',
        telephone: '',
        email: '',
        contact_principal: ''
    });
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!isEdit) return;
        api.get(`/api/clients/${id}`)
            .then((resp) => {
                const c = resp.data;
                setForm({
                    nom               : c.nom || '',
                    adresse           : c.adresse || '',
                    adresse_livraison : c.adresse_livraison || '',
                    pays              : c.pays || 'Tunisie',
                    code_postal       : c.code_postal || '',
                    telephone         : c.telephone || '',
                    email             : c.email || '',
                    contact_principal : c.contact_principal || ''
                });
            })
            .catch(() => {
                flash('danger', t('clientForm.clientNotFound'));
                navigate('/clients');
            })
            .finally(() => setLoading(false));
    }, [id]);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (isEdit) {
                await api.put(`/api/clients/${id}`, form);
                flash('success', t('clientForm.updatedSuccess'));
            } else {
                const resp = await api.post('/api/clients', form);
                flash('success', t('clientForm.addedSuccess'));
                if (resp.data?.id_client) {
                    navigate(`/clients/modifier/${resp.data.id_client}`);
                    return;
                }
            }
            navigate('/clients');
        } catch (err) {
            flash('danger', err.response?.data?.error || t('clientForm.saveError'));
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Spinner />;

    return (
        <div style={{ maxWidth: 1000 }}>
            <div className="card" style={{ borderRadius: 12 }}>
                <div className="card-body p-4">
                    <h5 className="mb-4" style={{ color: '#003087' }}>
                        {isEdit ? t('clientForm.edit') : t('clientForm.add')} {t('sidebar.clients').toLowerCase()}
                    </h5>
                    <form onSubmit={handleSubmit}>
                        <h6 className="mb-3" style={{ color: '#003087' }}>
                            <i className="bi bi-person"></i> {t('clientForm.generalInformation')}
                        </h6>
                        <div className="row mb-3">
                            <div className="col-md-6">
                                <label className="form-label">{t('clientForm.name')} <span className="text-danger">*</span></label>
                                <input type="text" name="nom" value={form.nom}
                                       onChange={handleChange} className="form-control" required />
                            </div>
                            <div className="col-md-3">
                                <label className="form-label">{t('clientForm.country')}</label>
                                <input type="text" name="pays" value={form.pays}
                                       onChange={handleChange} className="form-control" />
                            </div>
                            <div className="col-md-3">
                                <label className="form-label">{t('clientForm.postalCode')}</label>
                                <input type="text" name="code_postal" value={form.code_postal}
                                       onChange={handleChange} className="form-control" />
                            </div>
                        </div>

                        <div className="row mb-3">
                            <div className="col-md-6">
                                <label className="form-label">{t('clientForm.address')}</label>
                                <input type="text" name="adresse" value={form.adresse}
                                       onChange={handleChange} className="form-control" />
                            </div>
                            <div className="col-md-6">
                                <label className="form-label">{t('clientForm.deliveryAddress')}</label>
                                <input type="text" name="adresse_livraison" value={form.adresse_livraison}
                                       onChange={handleChange} className="form-control" />
                            </div>
                        </div>

                        <div className="row mb-3">
                            <div className="col-md-4">
                                <label className="form-label">{t('clientForm.phone')}</label>
                                <input type="text" name="telephone" value={form.telephone}
                                       onChange={handleChange} className="form-control" />
                            </div>
                            <div className="col-md-4">
                                <label className="form-label">{t('clientForm.email')}</label>
                                <input type="email" name="email" value={form.email}
                                       onChange={handleChange} className="form-control" />
                            </div>
                            <div className="col-md-4">
                                <label className="form-label">{t('clientForm.mainContact')}</label>
                                <input type="text" name="contact_principal" value={form.contact_principal}
                                       onChange={handleChange} className="form-control"
                                       placeholder={t('clientForm.mainContact')} />
                            </div>
                        </div>

                        <div className="d-flex gap-2 mt-4">
                            <button type="submit" className="btn btn-primary" disabled={saving}>
                                <i className="bi bi-check-circle"></i>{' '}
                                {saving ? t('clientForm.saving') : (isEdit ? t('clientForm.edit') : t('clientForm.add'))}
                            </button>
                            <Link to="/clients" className="btn btn-outline-secondary">{t('clientForm.cancel')}</Link>
                        </div>
                    </form>
                </div>
            </div>

            {isEdit && (
                <ContactsTable idClient={parseInt(id)} />
            )}

            {!isEdit && (
                <div className="alert alert-info mt-3" style={{ borderRadius: 12 }}>
                    <i className="bi bi-info-circle"></i>{' '}
                    {t('clientForm.addClient')} {t('contacts.noContacts').toLowerCase()}.
                </div>
            )}
        </div>
    );
}
