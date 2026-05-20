import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import { useFlash } from '../context/FlashContext';
import Spinner from './Spinner';

/**
 * Composant table des contacts d'un client.
 * Affiche, ajoute, modifie et supprime les contacts.
 *
 * Props:
 *   - idClient : ID du client (requis)
 */
export default function ContactsTable({ idClient }) {
    const { t } = useTranslation();
    const { flash } = useFlash();
    const [contacts, setContacts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [form, setForm] = useState({
        nom: '', email: '', telephone: '', poste: '', est_principal: false
    });

    const loadContacts = async () => {
        if (!idClient) {
            setContacts([]);
            setLoading(false);
            return;
        }
        try {
            const resp = await api.get(`/api/clients/${idClient}/contacts`);
            setContacts(resp.data);
        } catch (err) {
            console.error('Erreur chargement contacts:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadContacts();
    }, [idClient]);

    const reset = () => {
        setForm({ nom: '', email: '', telephone: '', poste: '', est_principal: false });
        setEditingId(null);
        setShowForm(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nom.trim()) {
            flash('danger', t('contacts.contactNameRequired'));
            return;
        }
        try {
            if (editingId) {
                await api.put(`/api/contacts/${editingId}`, form);
                flash('success', t('contacts.contactUpdated'));
            } else {
                await api.post(`/api/clients/${idClient}/contacts`, form);
                flash('success', t('contacts.contactAdded'));
            }
            reset();
            loadContacts();
        } catch (err) {
            flash('danger', err.response?.data?.error || t('clientForm.saveError'));
        }
    };

    const handleEdit = (c) => {
        setForm({
            nom: c.nom || '',
            email: c.email || '',
            telephone: c.telephone || '',
            poste: c.poste || '',
            est_principal: c.est_principal
        });
        setEditingId(c.id_contact);
        setShowForm(true);
    };

    const handleDelete = async (c) => {
        if (!window.confirm(t('contacts.deleteQuestion', { name: c.nom }))) return;
        try {
            await api.delete(`/api/contacts/${c.id_contact}`);
            flash('warning', t('contacts.contactDeleted'));
            loadContacts();
        } catch {
            flash('danger', t('clients.deleteError'));
        }
    };

    if (!idClient) {
        return (
            <div className="alert alert-info">
                <i className="bi bi-info-circle"></i>{' '}
                {t('common.noContactYet')}
            </div>
        );
    }

    return (
        <div className="card mt-3" style={{ borderRadius: 12 }}>
            <div className="card-body p-3">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <h6 className="mb-0" style={{ color: '#003087' }}>
                        <i className="bi bi-people"></i> {t('contacts.contacts')} ({contacts.length})
                    </h6>
                    {!showForm && (
                        <button type="button"
                                onClick={() => setShowForm(true)}
                                className="btn btn-sm btn-outline-primary">
                            <i className="bi bi-plus"></i> {t('contacts.addContact')}
                        </button>
                    )}
                </div>

                {showForm && (
                    <div className="card mb-3" style={{ background: '#f8f9fa', borderRadius: 10 }}>
                        <div className="card-body p-3">
                            <h6 className="mb-3" style={{ fontSize: 14 }}>
                                {editingId ? t('contacts.editContact') : t('contacts.newContact')}
                            </h6>
                            <div className="row g-2">
                                <div className="col-md-3">
                                    <label className="form-label" style={{ fontSize: 12 }}>
                                        {t('contacts.name')} <span className="text-danger">*</span>
                                    </label>
                                    <input type="text"
                                           value={form.nom}
                                           onChange={(e) => setForm({...form, nom: e.target.value})}
                                           className="form-control form-control-sm"
                                           placeholder="ex: M. Ben Ali"
                                           required />
                                </div>
                                <div className="col-md-3">
                                    <label className="form-label" style={{ fontSize: 12 }}>{t('contacts.email')}</label>
                                    <input type="email"
                                           value={form.email}
                                           onChange={(e) => setForm({...form, email: e.target.value})}
                                           className="form-control form-control-sm"
                                           placeholder="email@exemple.com" />
                                </div>
                                <div className="col-md-2">
                                    <label className="form-label" style={{ fontSize: 12 }}>{t('contacts.phone')}</label>
                                    <input type="text"
                                           value={form.telephone}
                                           onChange={(e) => setForm({...form, telephone: e.target.value})}
                                           className="form-control form-control-sm"
                                           placeholder="+216..." />
                                </div>
                                <div className="col-md-2">
                                    <label className="form-label" style={{ fontSize: 12 }}>{t('contacts.position')}</label>
                                    <input type="text"
                                           value={form.poste}
                                           onChange={(e) => setForm({...form, poste: e.target.value})}
                                           className="form-control form-control-sm"
                                           placeholder={t('contacts.position')} />
                                </div>
                                <div className="col-md-2 d-flex align-items-end">
                                    <div className="form-check">
                                        <input type="checkbox"
                                               checked={form.est_principal}
                                               onChange={(e) => setForm({...form, est_principal: e.target.checked})}
                                               className="form-check-input"
                                               id="est_principal" />
                                        <label htmlFor="est_principal" className="form-check-label" style={{ fontSize: 12 }}>
                                            {t('contacts.primary')}
                                        </label>
                                    </div>
                                </div>
                            </div>
                            <div className="d-flex gap-2 mt-3">
                                <button type="button"
                                        onClick={handleSubmit}
                                        className="btn btn-sm btn-primary">
                                    <i className="bi bi-check-circle"></i>{' '}
                                    {editingId ? t('contacts.editContact') : t('contacts.addContact')}
                                </button>
                                <button type="button"
                                        onClick={reset}
                                        className="btn btn-sm btn-outline-secondary">
                                    {t('contacts.cancel')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {loading ? (
                    <Spinner />
                ) : contacts.length === 0 ? (
                    <div className="text-center text-muted py-3" style={{ fontSize: 13 }}>
                        <i className="bi bi-inbox"></i> {t('contacts.noContacts')}
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-sm mb-0">
                            <thead style={{ background: '#f8f9fa' }}>
                                <tr>
                                    <th style={{ fontSize: 12 }}>{t('contacts.name')}</th>
                                    <th style={{ fontSize: 12 }}>{t('contacts.email')}</th>
                                    <th style={{ fontSize: 12 }}>{t('contacts.phone')}</th>
                                    <th style={{ fontSize: 12 }}>{t('contacts.position')}</th>
                                    <th style={{ fontSize: 12, width: 100 }}>{t('common.primary')}</th>
                                    <th style={{ fontSize: 12, width: 90 }}>{t('common.actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {contacts.map((c) => (
                                    <tr key={c.id_contact}>
                                        <td style={{ fontSize: 13, fontWeight: 600 }}>{c.nom}</td>
                                        <td style={{ fontSize: 12 }}>
                                            {c.email ? (
                                                <a href={`mailto:${c.email}`}>{c.email}</a>
                                            ) : '—'}
                                        </td>
                                        <td style={{ fontSize: 12 }}>{c.telephone || '—'}</td>
                                        <td style={{ fontSize: 12 }}>{c.poste || '—'}</td>
                                        <td>
                                            {c.est_principal ? (
                                                <span className="badge bg-success" style={{ fontSize: 10 }}>
                                                    <i className="bi bi-star-fill"></i> {t('contacts.primary')}
                                                </span>
                                            ) : (
                                                <span className="badge bg-light text-dark" style={{ fontSize: 10 }}>
                                                    {t('contacts.standard')}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <button type="button"
                                                    onClick={() => handleEdit(c)}
                                                    className="btn btn-sm btn-outline-primary"
                                                    title={t('contacts.editContact')}
                                                    style={{ padding: '2px 6px' }}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                            <button type="button"
                                                    onClick={() => handleDelete(c)}
                                                    className="btn btn-sm btn-outline-danger ms-1"
                                                    title={t('contacts.deleteQuestion', { name: c.nom })}
                                                    style={{ padding: '2px 6px' }}>
                                                <i className="bi bi-trash"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
