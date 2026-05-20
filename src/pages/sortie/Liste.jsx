import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';
import Pagination from '../../components/Pagination';
import usePagination from '../../services/usePagination';

const STATUT_CFG = {
    en_attente: { bg: '#fff8e1', color: '#b45309', icon: 'bi-clock-history'  },
    en_cours  : { bg: '#eff6ff', color: '#1d4ed8', icon: 'bi-arrow-repeat'   },
    expedie   : { bg: '#f0fdf4', color: '#15803d', icon: 'bi-check2-circle'  },
    annule    : { bg: '#fef2f2', color: '#b91c1c', icon: 'bi-x-circle'       },
};

const EMPTY_FORM = {
    id_client: '', nom_client: '', adresse_livraison: '',
    contact_principal: '', telephone: '', email: '',
    num_facture: '', date_livraison_prevue: '', notes: '',
};

export default function SortieListe() {
    const { flash }  = useFlash();
    const { t }      = useTranslation();
    const navigate   = useNavigate();

    const FILTRES = [
        { key: '',           label: t('sortie.all')        },
        { key: 'en_attente', label: t('sortie.pending')    },
        { key: 'en_cours',   label: t('sortie.inProgress') },
        { key: 'expedie',    label: t('sortie.shipped')    },
    ];

    const [filtreStatut, setFiltreStatut] = useState('');
    const {
        items: commandes, total, page, pages, perPage,
        search, loading,
        setPage, setPerPage, setSearch, refresh
    } = usePagination('/api/commandes', filtreStatut ? { statut: filtreStatut } : {});

    // ── Clients ──
    const [clients,      setClients]      = useState([]);
    const [clientSearch, setClientSearch] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);

    // ── Articles en stock (Option B) ──
    const [stockArticles,  setStockArticles]  = useState([]);
    const [artSearch,      setArtSearch]      = useState('');
    const [showArtDrop,    setShowArtDrop]    = useState(false);
    const [artLoading,     setArtLoading]     = useState(false);

    useEffect(() => {
        api.get('/api/clients').then(r => setClients(r.data)).catch(() => {});
    }, []);

    const searchStockArticles = async (q) => {
        setArtSearch(q);
        if (!q.trim()) { setStockArticles([]); setShowArtDrop(false); return; }
        setArtLoading(true);
        try {
            const params = { search: q };
            if (form.id_client) params.id_client = form.id_client;
            const r = await api.get('/api/commandes/stock-articles', { params });
            setStockArticles(r.data);
            setShowArtDrop(true);
        } catch (_) {}
        finally { setArtLoading(false); }
    };

    // ── Modal ──
    const [showModal,   setShowModal]   = useState(false);
    const [editingCmd,  setEditingCmd]  = useState(null); // null = création, object = édition
    const [form,        setForm]        = useState(EMPTY_FORM);
    const [details,     setDetails]     = useState([]);
    const [saving,      setSaving]      = useState(false);

    // ── Ligne en cours de saisie ──
    const EMPTY_LIGNE = { id_article: null, id_stock: null, code_barre: '', designation: '', quantite: 1, unite: '', qte_dispo: null };
    const [nouvLigne, setNouvLigne] = useState(EMPTY_LIGNE);

    // ── Import Excel ──
    const [importLoading, setImportLoading] = useState(false);
    const [importAlertes, setImportAlertes] = useState([]);
    const fileInputRef = useRef(null);

    // ── Détail commande sélectionnée ──
    const [selectedCmd,     setSelectedCmd]     = useState(null);
    const [selectedDetails, setSelectedDetails] = useState([]);
    const [detailLoading,   setDetailLoading]   = useState(false);
    const detailRef = useRef(null);

    // ── Actions commande ──
    const [actionLoading,     setActionLoading]     = useState(false);
    const [showExpedierModal, setShowExpedierModal] = useState(false);
    const [expedierErreurs,   setExpedierErreurs]   = useState([]);

    const openModal = () => {
        setEditingCmd(null);
        setForm(EMPTY_FORM);
        setDetails([]);
        setClientSearch('');
        setArtSearch('');
        setNouvLigne(EMPTY_LIGNE);
        setImportAlertes([]);
        setShowModal(true);
    };

    const openEditModal = async (cmd) => {
        setEditingCmd(cmd);
        setForm({
            id_client:             cmd.id_client || '',
            nom_client:            cmd.nom_client || '',
            adresse_livraison:     cmd.adresse_livraison || '',
            contact_principal:     cmd.contact_principal || '',
            telephone:             cmd.telephone || '',
            email:                 cmd.email || '',
            num_facture:           cmd.num_facture || '',
            date_livraison_prevue: cmd.date_livraison_prevue || '',
            notes:                 cmd.notes || '',
        });
        setClientSearch(cmd.nom_client || '');
        setArtSearch('');
        setNouvLigne(EMPTY_LIGNE);
        setImportAlertes([]);
        // Charger les lignes existantes
        try {
            const r = await api.get(`/api/commandes/${cmd.id_commande}/details`);
            setDetails(r.data.map(d => ({
                id_article:    d.id_article,
                id_stock:      null,
                code_barre:    d.code_barre || '',
                designation:   d.designation,
                quantite:      d.quantite,
                unite:         d.unite || '',
                qte_dispo:     null,
                prix_unitaire: d.prix_unitaire || 0,
            })));
        } catch (_) { setDetails([]); }
        setShowModal(true);
    };

    // ── Sélection client ──
    const selectClient = (cl) => {
        setForm(f => ({
            ...f,
            id_client:         cl.id_client,
            nom_client:        cl.nom,
            adresse_livraison: cl.adresse || f.adresse_livraison,
            contact_principal: cl.contact_principal || f.contact_principal,
            telephone:         cl.telephone || f.telephone,
            email:             cl.email || f.email,
        }));
        setClientSearch(cl.nom);
        setShowDropdown(false);
    };

    const filteredClients = clients.filter(c =>
        c.nom.toLowerCase().includes(clientSearch.toLowerCase())
    );

    // ── Sélection article depuis stock ──
    const selectArticle = (art) => {
        setNouvLigne(l => ({
            ...l,
            id_article  : art.id_article,
            id_stock    : art.id_stock,
            code_barre  : art.code_barre || '',
            designation : art.designation,
            unite       : art.unite,
            qte_dispo   : art.qte_dispo,
        }));
        setArtSearch(art.designation);
        setShowArtDrop(false);
    };

    // ── Ajouter ligne ──
    const ajouterLigne = () => {
        if (!nouvLigne.designation.trim() || nouvLigne.quantite < 1) return;
        if (nouvLigne.qte_dispo !== null && nouvLigne.quantite > nouvLigne.qte_dispo) {
            flash('warning', `Quantité demandée (${nouvLigne.quantite}) dépasse le stock disponible (${nouvLigne.qte_dispo})`);
            return;
        }
        setDetails(prev => [...prev, { ...nouvLigne }]);
        setNouvLigne(EMPTY_LIGNE);
        setArtSearch('');
        setStockArticles([]);
    };

    const supprimerLigne = (idx) => setDetails(prev => prev.filter((_, i) => i !== idx));

    // ── Import Excel ──
    const handleExcelImport = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImportLoading(true);
        setImportAlertes([]);
        const fd = new FormData();
        fd.append('file', file);
        try {
            const r = await api.post('/api/commandes/import-excel', fd);
            const lignes = r.data.lignes || [];
            setDetails(prev => [...prev, ...lignes]);
            if (r.data.alertes?.length > 0) {
                setImportAlertes(r.data.alertes);
            }
            const ok = lignes.filter(l => !l.alerte).length;
            flash(r.data.alertes?.length > 0 ? 'warning' : 'success',
                `${ok} ligne(s) importée(s)${r.data.alertes?.length ? ` — ${r.data.alertes.length} alerte(s)` : ''}`);
        } catch (err) {
            flash('danger', err.response?.data?.error || 'Erreur import Excel');
        } finally {
            setImportLoading(false);
            e.target.value = '';
        }
    };

    // ── Sauvegarde ──
    const saveCommande = async () => {
        if (!form.nom_client.trim() && !form.id_client) {
            flash('warning', 'Renseignez le client'); return;
        }
        if (!form.num_facture.trim()) {
            flash('warning', 'Le numéro de facture est requis'); return;
        }
        const lignesBloquantes = details.filter(d => d.alerte === 'introuvable');
        if (lignesBloquantes.length > 0) {
            flash('warning', `${lignesBloquantes.length} article(s) introuvable(s) en stock — corrigez avant d'enregistrer`);
            return;
        }
        setSaving(true);
        try {
            if (editingCmd) {
                await api.put(`/api/commandes/${editingCmd.id_commande}`, { ...form, details });
                flash('success', 'Commande modifiée');
                // Mettre à jour le panneau détail si la commande modifiée est sélectionnée
                if (selectedCmd?.id_commande === editingCmd.id_commande) {
                    setSelectedDetails(details.map((d, i) => ({ ...d, id_detail_commande: i })));
                }
            } else {
                await api.post('/api/commandes', { ...form, details });
                flash('success', 'Commande créée');
            }
            setShowModal(false);
            refresh();
        } catch (err) {
            flash('danger', err.response?.data?.error || 'Erreur lors de l\'enregistrement');
        } finally { setSaving(false); }
    };

    // ── Sélection commande ──
    const selectCommande = async (cmd) => {
        if (selectedCmd?.id_commande === cmd.id_commande) {
            setSelectedCmd(null); setSelectedDetails([]); return;
        }
        setSelectedCmd(cmd);
        setSelectedDetails([]);
        setDetailLoading(true);
        try {
            const r = await api.get(`/api/commandes/${cmd.id_commande}/details`);
            setSelectedDetails(r.data);
        } catch (_) { setSelectedDetails([]); }
        finally { setDetailLoading(false); }
        setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    };

    const changerStatut = async (cmd, statut) => {
        const msg = statut === 'annule'
            ? `Annuler la commande ${cmd.num_commande} ?`
            : `Passer la commande ${cmd.num_commande} en cours ?`;
        if (!window.confirm(msg)) return;
        setActionLoading(true);
        try {
            await api.patch(`/api/commandes/${cmd.id_commande}/statut`, { statut });
            flash('success', statut === 'annule' ? 'Commande annulée' : 'Commande confirmée — en cours');
            setSelectedCmd(c => c ? { ...c, statut } : null);
            refresh();
        } catch (err) {
            flash('danger', err.response?.data?.error || 'Erreur');
        } finally { setActionLoading(false); }
    };

    const ouvrirExpedier = () => {
        setExpedierErreurs([]);
        setShowExpedierModal(true);
    };

    const confirmerExpedier = async () => {
        setActionLoading(true);
        setExpedierErreurs([]);
        try {
            await api.post(`/api/commandes/${selectedCmd.id_commande}/expedier`);
            flash('success', `Commande ${selectedCmd.num_commande} expédiée — stock mis à jour`);
            setShowExpedierModal(false);
            setSelectedCmd(c => c ? { ...c, statut: 'expedie' } : null);
            refresh();
        } catch (err) {
            if (err.response?.status === 409) {
                setExpedierErreurs(err.response.data.erreurs || []);
            } else {
                flash('danger', err.response?.data?.error || 'Erreur lors de l\'expédition');
                setShowExpedierModal(false);
            }
        } finally { setActionLoading(false); }
    };

    const supprimerCommande = async (cmd) => {
        if (!window.confirm(`Supprimer la commande ${cmd.num_commande} ?`)) return;
        setActionLoading(true);
        try {
            await api.delete(`/api/commandes/${cmd.id_commande}`);
            flash('warning', 'Commande supprimée');
            setSelectedCmd(null);
            setSelectedDetails([]);
            refresh();
        } catch (err) {
            flash('danger', err.response?.data?.error || 'Erreur');
        } finally { setActionLoading(false); }
    };

    const imprimerBon = () => {
        const style = document.createElement('style');
        style.id = 'bon-print-style';
        style.innerHTML = `@media print {
            body > * { display: none !important; }
            #bon-livraison { display: block !important; position: fixed !important;
                             top: 0 !important; left: 0 !important; width: 100% !important; }
        }`;
        document.head.appendChild(style);
        window.print();
        setTimeout(() => document.getElementById('bon-print-style')?.remove(), 1500);
    };

    const statutBadge = (statut) => {
        const cfg = STATUT_CFG[statut] || STATUT_CFG.en_attente;
        return (
            <span className="badge d-inline-flex align-items-center gap-1"
                  style={{ background: cfg.bg, color: cfg.color, fontSize: 11, padding: '4px 8px' }}>
                <i className={`bi ${cfg.icon}`}></i>{t(`sortie.statut.${statut}`) || statut}
            </span>
        );
    };

    return (
        <>
            {/* ── En-tête ── */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-box-arrow-right me-2"></i>{t('sortie.title')}
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        {t('sortie.subtitle')}
                    </span>
                </div>
                <div className="d-flex gap-2 align-items-center">
                    <button className="btn btn-primary fw-semibold" style={{ borderRadius: 8 }} onClick={openModal}>
                        <i className="bi bi-plus-circle me-1"></i>{t('sortie.newOrder')}
                    </button>
                    <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 10 }}>
                        <div className="text-muted" style={{ fontSize: 11 }}>{t('sortie.title')}</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#003087' }}>{total}</div>
                    </div>
                </div>
            </div>

            {/* ── Filtres + Recherche ── */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="d-flex gap-2 mb-2 flex-wrap">
                    {FILTRES.map(f => (
                        <button key={f.key} onClick={() => { setFiltreStatut(f.key); setPage(1); }}
                                className="btn btn-sm"
                                style={{
                                    borderRadius: 20,
                                    background: filtreStatut === f.key ? '#003087' : '#f1f5f9',
                                    color:      filtreStatut === f.key ? '#fff'    : '#475569',
                                    border: '1px solid ' + (filtreStatut === f.key ? '#003087' : '#e2e8f0'),
                                    fontWeight: filtreStatut === f.key ? 600 : 400,
                                }}>
                            {f.label}
                        </button>
                    ))}
                </div>
                <div className="input-group">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search} onChange={e => setSearch(e.target.value)}
                           className="form-control border-start-0"
                           placeholder={t('sortie.searchPlaceholder')} />
                    {search && (
                        <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>
                            <i className="bi bi-x"></i>
                        </button>
                    )}
                </div>
            </div>

            {/* ── Tableau ── */}
            {loading ? <Spinner /> : commandes.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <i className="bi bi-box-arrow-right" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                    <p className="mt-2">{t('sortie.noOrder')}</p>
                    <button className="btn btn-primary btn-sm mt-1" onClick={openModal}>
                        <i className="bi bi-plus-circle me-1"></i>{t('sortie.createFirst')}
                    </button>
                </div>
            ) : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 12, overflow: 'hidden' }}>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="table table-hover table-sm mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc' }}>
                                    <tr>
                                        <th className="ps-4 py-3 text-muted fw-semibold" style={{ width: 160 }}>{t('sortie.orderNumber')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('sortie.client')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('sortie.deliveryAddress')}</th>
                                        <th className="py-3 text-muted fw-semibold">{t('sortie.mainContact')}</th>
                                        <th className="py-3 text-muted fw-semibold" style={{ width: 130 }}>{t('sortie.phone')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 80 }}>{t('sortie.lines')}</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 130 }}>{t('sortie.status')}</th>
                                        <th className="pe-4 py-3 text-muted fw-semibold" style={{ width: 120 }}>{t('sortie.date')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {commandes.map(cmd => {
                                        const isSel = selectedCmd?.id_commande === cmd.id_commande;
                                        return (
                                            <tr key={cmd.id_commande} onClick={() => selectCommande(cmd)}
                                                style={{
                                                    cursor: 'pointer',
                                                    borderLeft: `3px solid ${isSel ? '#003087' : '#e2e8f0'}`,
                                                    background: isSel ? '#eff6ff' : undefined,
                                                }}>
                                                <td className="ps-4">
                                                    <span className="badge px-2 py-1"
                                                          style={{ background: '#e8f0fe', color: '#003087', fontSize: 11, fontFamily: 'monospace' }}>
                                                        {cmd.num_commande}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="fw-semibold">{cmd.nom_client || '—'}</div>
                                                    {cmd.email && (
                                                        <div className="text-muted" style={{ fontSize: 11 }}>
                                                            <i className="bi bi-envelope me-1"></i>{cmd.email}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="text-muted" style={{ maxWidth: 180, fontSize: 12 }}>{cmd.adresse_livraison || '—'}</td>
                                                <td style={{ fontSize: 12 }}>{cmd.contact_principal || '—'}</td>
                                                <td style={{ fontSize: 12 }}>{cmd.telephone || '—'}</td>
                                                <td className="text-center">
                                                    <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>{cmd.nb_lignes}</span>
                                                </td>
                                                <td className="text-center">{statutBadge(cmd.statut)}</td>
                                                <td className="pe-4 text-muted" style={{ fontSize: 12 }}>{cmd.date_commande || '—'}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <Pagination page={page} perPage={perPage} total={total} pages={pages}
                                onPageChange={setPage} onPerPageChange={setPerPage} />
                </>
            )}

            {/* ── Détail commande ── */}
            {selectedCmd && (
                <div ref={detailRef} className="card border-0 shadow-sm mt-4"
                     style={{ borderRadius: 12, overflow: 'hidden', border: '2px solid #003087' }}>
                    <div className="px-4 py-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
                         style={{ background: '#003087' }}>
                        <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>
                            <i className="bi bi-list-ul me-2"></i>
                            {selectedCmd.num_commande} · {selectedCmd.nom_client}
                        </span>
                        <div className="d-flex gap-2 flex-wrap">
                            {/* Confirmer (en_attente → en_cours) */}
                            {selectedCmd.statut === 'en_attente' && (
                                <button className="btn btn-sm fw-semibold"
                                        style={{ color: '#1d4ed8', background: '#dbeafe', border: 'none', borderRadius: 8 }}
                                        disabled={actionLoading}
                                        onClick={() => changerStatut(selectedCmd, 'en_cours')}>
                                    <i className="bi bi-play-circle me-1"></i>Confirmer
                                </button>
                            )}
                            {/* Préparer / picking (en_cours) */}
                            {selectedCmd.statut === 'en_cours' && (
                                <button className="btn btn-sm fw-semibold"
                                        style={{ color: '#15803d', background: '#dcfce7', border: 'none', borderRadius: 8 }}
                                        disabled={actionLoading}
                                        onClick={() => navigate(`/sortie/${selectedCmd.id_commande}/picking`)}>
                                    <i className="bi bi-geo-alt me-1"></i>Préparer
                                </button>
                            )}
                            {/* Bon de livraison (expedie) */}
                            {selectedCmd.statut === 'expedie' && (
                                <button className="btn btn-sm fw-semibold"
                                        style={{ color: '#003087', background: '#fff', border: 'none', borderRadius: 8 }}
                                        onClick={imprimerBon}>
                                    <i className="bi bi-printer me-1"></i>Bon de livraison
                                </button>
                            )}
                            {/* Annuler (en_attente ou en_cours) */}
                            {(selectedCmd.statut === 'en_attente' || selectedCmd.statut === 'en_cours') && (
                                <button className="btn btn-sm"
                                        style={{ color: '#fca5a5', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 8 }}
                                        disabled={actionLoading}
                                        onClick={() => changerStatut(selectedCmd, 'annule')}>
                                    <i className="bi bi-x-circle me-1"></i>Annuler
                                </button>
                            )}
                            {/* Modifier (pas si expédié) */}
                            {selectedCmd.statut !== 'expedie' && (
                                <button className="btn btn-sm fw-semibold"
                                        style={{ color: '#003087', background: '#fff', border: 'none', borderRadius: 8 }}
                                        onClick={() => openEditModal(selectedCmd)}>
                                    <i className="bi bi-pencil-square me-1"></i>{t('sortie.modify')}
                                </button>
                            )}
                            {/* Supprimer (pas si expédié) */}
                            {selectedCmd.statut !== 'expedie' && (
                                <button className="btn btn-sm"
                                        style={{ color: '#fca5a5', background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: 8 }}
                                        disabled={actionLoading}
                                        onClick={() => supprimerCommande(selectedCmd)}>
                                    <i className="bi bi-trash"></i>
                                </button>
                            )}
                            {/* Fermer */}
                            <button className="btn btn-sm"
                                    style={{ color: '#fff', background: 'rgba(255,255,255,0.15)', border: 'none' }}
                                    onClick={() => { setSelectedCmd(null); setSelectedDetails([]); }}>
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>
                    </div>
                    <div className="px-4 py-2 d-flex gap-4 flex-wrap"
                         style={{ background: '#eff6ff', borderBottom: '1px solid #c7d7fe', fontSize: 12 }}>
                        {selectedCmd.adresse_livraison && (
                            <span><i className="bi bi-geo-alt me-1 text-primary"></i>{selectedCmd.adresse_livraison}</span>
                        )}
                        {selectedCmd.contact_principal && (
                            <span><i className="bi bi-person me-1 text-primary"></i>{selectedCmd.contact_principal}</span>
                        )}
                        {selectedCmd.telephone && (
                            <span><i className="bi bi-telephone me-1 text-primary"></i>{selectedCmd.telephone}</span>
                        )}
                        {selectedCmd.email && (
                            <span><i className="bi bi-envelope me-1 text-primary"></i>{selectedCmd.email}</span>
                        )}
                        {selectedCmd.date_livraison_prevue && (
                            <span><i className="bi bi-calendar-check me-1 text-primary"></i>Livraison : {selectedCmd.date_livraison_prevue}</span>
                        )}
                        {selectedCmd.notes && (
                            <span className="text-muted"><i className="bi bi-chat-left-text me-1"></i>{selectedCmd.notes}</span>
                        )}
                    </div>
                    <div className="p-4">
                        {detailLoading ? (
                            <div className="text-center py-3">
                                <span className="spinner-border spinner-border-sm text-primary"></span>
                            </div>
                        ) : selectedDetails.length === 0 ? (
                            <div className="text-center text-muted py-4" style={{ fontSize: 13 }}>
                                <i className="bi bi-inbox" style={{ fontSize: '2.5rem', display: 'block', opacity: 0.2 }}></i>
                                <p className="mt-2">{t('sortie.noDetail')}</p>
                            </div>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table className="table table-sm mb-0 align-middle" style={{ fontSize: 13 }}>
                                    <thead style={{ background: '#f8fafc' }}>
                                        <tr>
                                            <th className="ps-3 py-2 text-muted fw-semibold" style={{ width: 50 }}>{t('sortie.lineNumber')}</th>
                                            <th className="py-2 text-muted fw-semibold" style={{ width: 130 }}>{t('sortie.code')}</th>
                                            <th className="py-2 text-muted fw-semibold">{t('sortie.designation')}</th>
                                            <th className="py-2 text-muted fw-semibold" style={{ width: 120 }}>Client</th>
                                            <th className="pe-3 py-2 text-muted fw-semibold text-center" style={{ width: 110 }}>{t('sortie.ordered')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedDetails.map((d, i) => (
                                            <tr key={d.id_detail_commande} style={{ borderLeft: '3px solid #c7d7fe' }}>
                                                <td className="ps-3 text-center">
                                                    <span className="badge" style={{ background: '#e8f0fe', color: '#003087', fontWeight: 700 }}>
                                                        {i + 1}
                                                    </span>
                                                </td>
                                                <td>
                                                    {d.code_barre
                                                        ? <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#475569' }}>
                                                            <i className="bi bi-upc me-1"></i>{d.code_barre}
                                                          </span>
                                                        : <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                                    }
                                                </td>
                                                <td className="fw-semibold">{d.designation}</td>
                                                <td>
                                                    {d.client_nom
                                                        ? <span className="badge" style={{ background: '#e8f0fe', color: '#003087', fontSize: 10 }}>
                                                            {d.client_nom}
                                                          </span>
                                                        : <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                                    }
                                                </td>
                                                <td className="pe-3 text-center fw-bold" style={{ color: '#003087', fontSize: 16 }}>
                                                    {d.quantite}
                                                    {d.unite && <span className="text-muted ms-1" style={{ fontSize: 11, fontWeight: 400 }}>{d.unite}</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot style={{ background: '#f8fafc' }}>
                                        <tr>
                                            <td colSpan="4" className="ps-3 py-2 fw-semibold text-muted" style={{ fontSize: 12 }}>
                                                {selectedDetails.length} article(s)
                                            </td>
                                            <td className="pe-3 text-center fw-bold" style={{ color: '#003087' }}>
                                                {selectedDetails.reduce((s, d) => s + d.quantite, 0)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── Modal Nouvelle commande ── */}
            {showModal && (
                <>
                    <div className="modal-backdrop fade show" style={{ zIndex: 1040 }}
                         onClick={() => setShowModal(false)}></div>
                    <div className="modal fade show d-block" style={{ zIndex: 1050 }} tabIndex="-1">
                        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
                            <div className="modal-content" style={{ borderRadius: 12 }}>
                                <div className="modal-header"
                                     style={{ background: '#003087', color: 'white', borderRadius: '12px 12px 0 0' }}>
                                    <h5 className="modal-title" style={{ fontSize: 15 }}>
                                        {editingCmd
                                            ? <><i className="bi bi-pencil-square me-2"></i>{t('sortie.modalEditTitle')} — {editingCmd.num_commande}</>
                                            : <><i className="bi bi-plus-circle me-2"></i>{t('sortie.modalTitle')}</>
                                        }
                                    </h5>
                                    <button type="button" className="btn-close btn-close-white"
                                            onClick={() => setShowModal(false)}></button>
                                </div>

                                <div className="modal-body p-4">

                                    {/* ── Informations client ── */}
                                    <div className="card border-0 p-3 mb-4"
                                         style={{ borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                        <div className="fw-semibold mb-3" style={{ color: '#003087', fontSize: 13 }}>
                                            <i className="bi bi-person-fill me-1"></i>{t('sortie.clientInfo')}
                                        </div>
                                        <div className="row g-3">
                                            {/* Client autocomplete */}
                                            <div className="col-md-6 position-relative">
                                                <label className="form-label form-label-sm">
                                                    {t('sortie.clientLabel')} <span className="text-danger">*</span>
                                                </label>
                                                <input type="text" className="form-control form-control-sm"
                                                       placeholder={t('common.search') + '...'}

                                                       value={clientSearch}
                                                       onChange={e => {
                                                           setClientSearch(e.target.value);
                                                           setForm(f => ({ ...f, nom_client: e.target.value, id_client: '' }));
                                                           setShowDropdown(true);
                                                       }}
                                                       onFocus={() => setShowDropdown(true)}
                                                       onBlur={() => setTimeout(() => setShowDropdown(false), 200)} />
                                                {showDropdown && clientSearch && filteredClients.length > 0 && (
                                                    <div className="border bg-white shadow-sm position-absolute w-100"
                                                         style={{ zIndex: 9999, borderRadius: 8, maxHeight: 180, overflowY: 'auto', top: '100%' }}>
                                                        {filteredClients.slice(0, 8).map(cl => (
                                                            <div key={cl.id_client}
                                                                 className="px-3 py-2"
                                                                 style={{ cursor: 'pointer', fontSize: 13 }}
                                                                 onMouseDown={() => selectClient(cl)}>
                                                                <span className="fw-semibold">{cl.nom}</span>
                                                                {cl.adresse && <span className="text-muted ms-2" style={{ fontSize: 11 }}>{cl.adresse}</span>}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            {/* N° Facture → preview num_commande */}
                                            <div className="col-md-6">
                                                <label className="form-label form-label-sm">
                                                    {t('sortie.invoiceNumber')} <span className="text-danger">*</span>
                                                </label>
                                                <input type="text" className="form-control form-control-sm"
                                                       placeholder="ex: FAC-2025-001"
                                                       value={form.num_facture}
                                                       onChange={e => setForm(f => ({ ...f, num_facture: e.target.value }))} />
                                                {form.num_facture && (form.nom_client || clientSearch) && (
                                                    <div className="mt-1" style={{ fontSize: 11, color: '#0369a1' }}>
                                                        <i className="bi bi-hash me-1"></i>{t('sortie.orderNumberPreview')} : <strong>
                                                            {(form.nom_client || clientSearch).substring(0, 3).toUpperCase()}-{form.num_facture}
                                                        </strong>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="col-md-6">
                                                <label className="form-label form-label-sm">{t('sortie.address')}</label>
                                                <input type="text" className="form-control form-control-sm"
                                                       value={form.adresse_livraison}
                                                       onChange={e => setForm(f => ({ ...f, adresse_livraison: e.target.value }))} />
                                            </div>
                                            <div className="col-md-6">
                                                <label className="form-label form-label-sm">{t('sortie.contact')}</label>
                                                <input type="text" className="form-control form-control-sm"
                                                       value={form.contact_principal}
                                                       onChange={e => setForm(f => ({ ...f, contact_principal: e.target.value }))} />
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label form-label-sm">{t('sortie.phone')}</label>
                                                <input type="tel" className="form-control form-control-sm"
                                                       value={form.telephone}
                                                       onChange={e => setForm(f => ({ ...f, telephone: e.target.value }))} />
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label form-label-sm">{t('sortie.email')}</label>
                                                <input type="email" className="form-control form-control-sm"
                                                       value={form.email}
                                                       onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label form-label-sm">{t('sortie.deliveryDate')}</label>
                                                <input type="date" className="form-control form-control-sm"
                                                       value={form.date_livraison_prevue}
                                                       onChange={e => setForm(f => ({ ...f, date_livraison_prevue: e.target.value }))} />
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label form-label-sm">{t('sortie.notes')}</label>
                                                <textarea className="form-control form-control-sm" rows="2"
                                                          value={form.notes}
                                                          onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    {/* ── Articles (Option B — stock validé) ── */}
                                    <div className="card border-0 p-3"
                                         style={{ borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                                        <div className="d-flex align-items-center justify-content-between mb-3">
                                            <span className="fw-semibold" style={{ color: '#003087', fontSize: 13 }}>
                                                <i className="bi bi-boxes me-1"></i>{t('sortie.articles')}
                                                {details.length > 0 && (
                                                    <span className="badge ms-2"
                                                          style={{ background: '#003087', color: '#fff', fontSize: 11 }}>
                                                        {details.length}
                                                    </span>
                                                )}
                                            </span>
                                            <div className="d-flex gap-2">
                                                <input type="file" accept=".xlsx,.xls" ref={fileInputRef}
                                                       style={{ display: 'none' }} onChange={handleExcelImport} />
                                                <button className="btn btn-sm btn-outline-success"
                                                        style={{ borderRadius: 8 }}
                                                        disabled={importLoading}
                                                        onClick={() => fileInputRef.current?.click()}>
                                                    {importLoading
                                                        ? <span className="spinner-border spinner-border-sm me-1"></span>
                                                        : <i className="bi bi-file-earmark-excel me-1"></i>
                                                    }
                                                    {t('sortie.importExcel')}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Alertes import */}
                                        {importAlertes.length > 0 && (
                                            <div className="alert alert-warning py-2 mb-3" style={{ fontSize: 12 }}>
                                                <div className="fw-semibold mb-1">
                                                    <i className="bi bi-exclamation-triangle me-1"></i>
                                                    {importAlertes.length} alerte(s) détectée(s) :
                                                </div>
                                                {importAlertes.map((a, i) => (
                                                    <div key={i}>• {a}</div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Saisie article depuis stock */}
                                        <div className="row g-2 mb-3 align-items-end">
                                            <div className="col-md-5 position-relative">
                                                <label className="form-label form-label-sm">
                                                    {t('sortie.articleLabel')}
                                                    <span className="text-muted ms-1" style={{ fontSize: 10 }}>
                                                        — {t('sortie.stockOnly')}
                                                    </span>
                                                </label>
                                                <div className="input-group input-group-sm">
                                                    <input type="text" className="form-control form-control-sm"
                                                           placeholder={t('common.search') + '...'}

                                                           value={artSearch}
                                                           onChange={e => searchStockArticles(e.target.value)}
                                                           onFocus={() => artSearch && setShowArtDrop(true)}
                                                           onBlur={() => setTimeout(() => setShowArtDrop(false), 200)} />
                                                    {artLoading && (
                                                        <span className="input-group-text">
                                                            <span className="spinner-border spinner-border-sm"></span>
                                                        </span>
                                                    )}
                                                </div>
                                                {showArtDrop && stockArticles.length > 0 && (
                                                    <div className="border bg-white shadow-sm position-absolute w-100"
                                                         style={{ zIndex: 9999, borderRadius: 8, maxHeight: 200, overflowY: 'auto', top: '100%', left: 0 }}>
                                                        {stockArticles.map(art => (
                                                            <div key={art.id_article}
                                                                 className="px-3 py-2 d-flex justify-content-between align-items-center"
                                                                 style={{ cursor: 'pointer', fontSize: 12, borderBottom: '1px solid #f1f5f9' }}
                                                                 onMouseDown={() => selectArticle(art)}>
                                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                                    <div className="fw-semibold">{art.designation}</div>
                                                                    <div className="d-flex gap-2 align-items-center mt-1">
                                                                        <span className="badge"
                                                                              style={{ background: '#e8f0fe', color: '#003087', fontSize: 9 }}>
                                                                            <i className="bi bi-person me-1"></i>{art.client_nom}
                                                                        </span>
                                                                        {art.code_barre && (
                                                                            <span className="text-muted" style={{ fontSize: 10 }}>
                                                                                <i className="bi bi-upc me-1"></i>{art.code_barre}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <span className="badge ms-2 flex-shrink-0"
                                                                      style={{ background: '#dcfce7', color: '#15803d', fontSize: 11 }}>
                                                                    {art.qte_dispo} {art.unite}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                {showArtDrop && artSearch && stockArticles.length === 0 && !artLoading && (
                                                    <div className="border bg-white shadow-sm position-absolute w-100 px-3 py-2 text-muted"
                                                         style={{ zIndex: 9999, borderRadius: 8, top: '100%', fontSize: 12 }}>
                                                        <i className="bi bi-exclamation-circle me-1"></i>
                                                        Aucun article en stock pour "{artSearch}"
                                                    </div>
                                                )}
                                            </div>

                                            {/* Qté dispo badge */}
                                            <div className="col-md-2">
                                                <label className="form-label form-label-sm">{t('sortie.available')}</label>
                                                <div className="form-control form-control-sm text-center fw-bold"
                                                     style={{
                                                         background: nouvLigne.qte_dispo !== null ? '#f0fdf4' : '#f8fafc',
                                                         color: nouvLigne.qte_dispo !== null ? '#15803d' : '#94a3b8',
                                                         border: '1px solid #e2e8f0'
                                                     }}>
                                                    {nouvLigne.qte_dispo !== null ? nouvLigne.qte_dispo : '—'}
                                                </div>
                                            </div>

                                            {/* Qté commandée */}
                                            <div className="col-md-2">
                                                <label className="form-label form-label-sm">{t('sortie.ordered')}</label>
                                                <input type="number" min="1" className="form-control form-control-sm"
                                                       style={{
                                                           borderColor: nouvLigne.qte_dispo !== null && nouvLigne.quantite > nouvLigne.qte_dispo
                                                               ? '#dc2626' : undefined
                                                       }}
                                                       value={nouvLigne.quantite}
                                                       onChange={e => setNouvLigne(l => ({ ...l, quantite: parseInt(e.target.value) || 1 }))} />
                                                {nouvLigne.qte_dispo !== null && nouvLigne.quantite > nouvLigne.qte_dispo && (
                                                    <div style={{ fontSize: 10, color: '#dc2626' }}>
                                                        Dépasse le stock !
                                                    </div>
                                                )}
                                            </div>

                                            {/* Unité (auto-remplie) */}
                                            <div className="col-md-2">
                                                <label className="form-label form-label-sm">{t('sortie.unit')}</label>
                                                <input type="text" className="form-control form-control-sm"
                                                       value={nouvLigne.unite}
                                                       onChange={e => setNouvLigne(l => ({ ...l, unite: e.target.value }))} />
                                            </div>

                                            <div className="col-md-1">
                                                <button className="btn btn-primary btn-sm w-100"
                                                        style={{ borderRadius: 8 }}
                                                        disabled={!nouvLigne.designation.trim()}
                                                        onClick={ajouterLigne}>
                                                    <i className="bi bi-plus"></i>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Liste lignes */}
                                        {details.length === 0 ? (
                                            <div className="text-center text-muted py-3" style={{ fontSize: 13 }}>
                                                <i className="bi bi-inbox me-1"></i>
                                                {t('sortie.noArticle')}
                                            </div>
                                        ) : (
                                            <div style={{ overflowX: 'auto' }}>
                                                <table className="table table-sm mb-0 align-middle" style={{ fontSize: 12 }}>
                                                    <thead style={{ background: '#e8f0fe' }}>
                                                        <tr>
                                                            <th className="ps-3 py-2" style={{ width: 36 }}>#</th>
                                                            <th className="py-2" style={{ width: 120 }}>{t('sortie.code')}</th>
                                                            <th className="py-2">{t('sortie.designation')}</th>
                                                            <th className="py-2" style={{ width: 110 }}>Client</th>
                                                            <th className="py-2 text-center" style={{ width: 80 }}>{t('sortie.available')}</th>
                                                            <th className="py-2 text-center" style={{ width: 80 }}>{t('sortie.ordered')}</th>
                                                            <th className="py-2 text-center" style={{ width: 60 }}>{t('sortie.unit')}</th>
                                                            <th className="pe-3 py-2" style={{ width: 40 }}></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {details.map((d, i) => {
                                                            const depasse = d.qte_dispo !== null && d.quantite > d.qte_dispo;
                                                            const introuvable = d.alerte === 'introuvable';
                                                            return (
                                                                <tr key={i}
                                                                    style={{ borderLeft: `3px solid ${introuvable ? '#dc2626' : depasse ? '#f59e0b' : '#c7d7fe'}` }}>
                                                                    <td className="ps-3 text-muted">{i + 1}</td>
                                                                    <td>
                                                                        {d.code_barre
                                                                            ? <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#475569' }}>
                                                                                <i className="bi bi-upc me-1"></i>{d.code_barre}
                                                                              </span>
                                                                            : <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                                                        }
                                                                    </td>
                                                                    <td>
                                                                        <div className="fw-semibold">{d.designation}</div>
                                                                        {introuvable && (
                                                                            <div style={{ fontSize: 10, color: '#dc2626' }}>
                                                                                <i className="bi bi-exclamation-circle me-1"></i>Introuvable en stock
                                                                            </div>
                                                                        )}
                                                                        {depasse && !introuvable && (
                                                                            <div style={{ fontSize: 10, color: '#f59e0b' }}>
                                                                                <i className="bi bi-exclamation-triangle me-1"></i>
                                                                                Dépasse le stock ({d.qte_dispo})
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td>
                                                                        {d.client_nom
                                                                            ? <span className="badge" style={{ background: '#e8f0fe', color: '#003087', fontSize: 10 }}>
                                                                                {d.client_nom}
                                                                              </span>
                                                                            : <span className="text-muted" style={{ fontSize: 11 }}>—</span>
                                                                        }
                                                                    </td>
                                                                    <td className="text-center" style={{ color: introuvable ? '#dc2626' : '#15803d', fontWeight: 600 }}>
                                                                        {d.qte_dispo !== null ? d.qte_dispo : '—'}
                                                                    </td>
                                                                    <td className="text-center fw-bold"
                                                                        style={{ color: depasse ? '#dc2626' : '#003087' }}>
                                                                        {d.quantite}
                                                                    </td>
                                                                    <td className="text-center text-muted">{d.unite || '—'}</td>
                                                                    <td className="pe-3 text-center">
                                                                        <button className="btn btn-sm btn-outline-danger"
                                                                                style={{ padding: '1px 6px' }}
                                                                                onClick={() => supprimerLigne(i)}>
                                                                            <i className="bi bi-x"></i>
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="modal-footer border-0 pt-0">
                                    <button className="btn btn-outline-secondary"
                                            onClick={() => setShowModal(false)} disabled={saving}>
                                        {t('common.cancel')}
                                    </button>
                                    <button className="btn btn-primary fw-semibold"
                                            disabled={saving} onClick={saveCommande}>
                                        {saving
                                            ? <><span className="spinner-border spinner-border-sm me-2"></span>{t('common.saving')}</>
                                            : editingCmd
                                                ? <><i className="bi bi-check2-circle me-1"></i>{t('sortie.saveEdit')}</>
                                                : <><i className="bi bi-check2-circle me-1"></i>{t('sortie.save')}</>
                                        }
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
            {/* ── Modal Expédition ── */}
            {showExpedierModal && selectedCmd && (
                <>
                    <div className="modal-backdrop fade show" style={{ zIndex: 2040 }}></div>
                    <div className="modal fade show d-block" style={{ zIndex: 2050 }} tabIndex="-1">
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content" style={{ borderRadius: 12 }}>
                                <div className="modal-header"
                                     style={{ background: '#15803d', color: '#fff', borderRadius: '12px 12px 0 0' }}>
                                    <h5 className="modal-title" style={{ fontSize: 15 }}>
                                        <i className="bi bi-send me-2"></i>Confirmer l'expédition
                                    </h5>
                                    <button className="btn-close btn-close-white"
                                            onClick={() => setShowExpedierModal(false)}></button>
                                </div>
                                <div className="modal-body">
                                    {expedierErreurs.length > 0 ? (
                                        <div className="alert alert-danger py-2 mb-0">
                                            <div className="fw-semibold mb-2" style={{ fontSize: 13 }}>
                                                <i className="bi bi-exclamation-triangle me-1"></i>
                                                Stock insuffisant pour {expedierErreurs.length} article(s) :
                                            </div>
                                            {expedierErreurs.map((e, i) => (
                                                <div key={i} style={{ fontSize: 12, marginBottom: 3 }}>
                                                    • <strong>{e.designation}</strong> : demandé{' '}
                                                    <span className="text-danger fw-bold">{e.demande}</span>{' '}
                                                    — disponible <span className="fw-bold">{e.disponible}</span>
                                                    {e.unite ? ` ${e.unite}` : ''}
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <>
                                            <p style={{ fontSize: 13, marginBottom: 12 }}>
                                                Expédier la commande <strong>{selectedCmd.num_commande}</strong> pour{' '}
                                                <strong>{selectedCmd.nom_client}</strong> ?
                                            </p>
                                            <div className="alert alert-warning py-2 mb-3" style={{ fontSize: 12 }}>
                                                <i className="bi bi-exclamation-triangle me-1"></i>
                                                Le stock de {selectedDetails.length} article(s) sera définitivement decrementé.
                                            </div>
                                            <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                                                {selectedDetails.map((d, i) => (
                                                    <div key={i}
                                                         className="d-flex justify-content-between align-items-center py-2"
                                                         style={{ borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                                                        <span>{d.designation}</span>
                                                        <span className="fw-bold" style={{ color: '#003087' }}>
                                                            {d.quantite} {d.unite || ''}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                                <div className="modal-footer border-0 pt-0">
                                    <button className="btn btn-outline-secondary btn-sm"
                                            onClick={() => setShowExpedierModal(false)}>
                                        {t('common.cancel')}
                                    </button>
                                    {expedierErreurs.length === 0 && (
                                        <button className="btn btn-success btn-sm fw-semibold"
                                                disabled={actionLoading}
                                                onClick={confirmerExpedier}>
                                            {actionLoading
                                                ? <><span className="spinner-border spinner-border-sm me-1"></span>En cours...</>
                                                : <><i className="bi bi-send me-1"></i>Confirmer l'expédition</>
                                            }
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* ── Bon de livraison (zone d'impression masquée) ── */}
            {selectedCmd && (
                <div id="bon-livraison" style={{ position: 'fixed', top: '-9999px', left: '-9999px', width: '210mm' }}>
                    <div style={{ padding: '20mm', fontFamily: 'Arial, sans-serif', fontSize: 13 }}>
                        {/* En-tête */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, borderBottom: '2px solid #003087', paddingBottom: 16 }}>
                            <div>
                                <div style={{ fontSize: 26, fontWeight: 900, color: '#003087', letterSpacing: -1 }}>GEODIS</div>
                                <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>Logistique · Bon de livraison</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: 18, fontWeight: 700, color: '#003087' }}>BON DE LIVRAISON</div>
                                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>N° {selectedCmd.num_commande}</div>
                                <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
                                    Date : {new Date().toLocaleDateString('fr-FR')}
                                </div>
                                {selectedCmd.date_livraison_prevue && (
                                    <div style={{ fontSize: 11, color: '#666' }}>
                                        Livraison prévue : {selectedCmd.date_livraison_prevue}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Client */}
                        <div style={{ border: '1px solid #ddd', borderRadius: 6, padding: '12px 16px', marginBottom: 24 }}>
                            <div style={{ fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Destinataire</div>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedCmd.nom_client}</div>
                            {selectedCmd.adresse_livraison && <div style={{ marginTop: 4 }}>{selectedCmd.adresse_livraison}</div>}
                            <div style={{ marginTop: 6, display: 'flex', gap: 24, fontSize: 12, color: '#555' }}>
                                {selectedCmd.contact_principal && <span>Contact : {selectedCmd.contact_principal}</span>}
                                {selectedCmd.telephone && <span>Tél : {selectedCmd.telephone}</span>}
                                {selectedCmd.email && <span>{selectedCmd.email}</span>}
                            </div>
                        </div>

                        {/* Tableau articles */}
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                <tr style={{ background: '#003087', color: '#fff' }}>
                                    <th style={{ padding: '8px 12px', textAlign: 'left', width: 36 }}>N°</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left', width: 120 }}>Code</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Désignation</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'center', width: 80 }}>Qté</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'center', width: 60 }}>Unité</th>
                                </tr>
                            </thead>
                            <tbody>
                                {selectedDetails.map((d, i) => (
                                    <tr key={i} style={{ borderBottom: '1px solid #eee', background: i % 2 === 0 ? '#fff' : '#f9fafb' }}>
                                        <td style={{ padding: '7px 12px', color: '#888' }}>{i + 1}</td>
                                        <td style={{ padding: '7px 12px', fontFamily: 'monospace', fontSize: 11, color: '#475569' }}>
                                            {d.code_barre || '—'}
                                        </td>
                                        <td style={{ padding: '7px 12px', fontWeight: 600 }}>{d.designation}</td>
                                        <td style={{ padding: '7px 12px', textAlign: 'center', fontWeight: 700, fontSize: 15, color: '#003087' }}>
                                            {d.quantite}
                                        </td>
                                        <td style={{ padding: '7px 12px', textAlign: 'center', color: '#666' }}>
                                            {d.unite || '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr style={{ background: '#f1f5f9', fontWeight: 700 }}>
                                    <td colSpan="3" style={{ padding: '8px 12px', textAlign: 'right', fontSize: 13 }}>
                                        Total articles :
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center', fontSize: 16, color: '#003087' }}>
                                        {selectedDetails.reduce((s, d) => s + d.quantite, 0)}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>

                        {/* Notes */}
                        {selectedCmd.notes && (
                            <div style={{ marginTop: 20, padding: '10px 14px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: 10, color: '#888', textTransform: 'uppercase', marginBottom: 4 }}>Notes</div>
                                <div>{selectedCmd.notes}</div>
                            </div>
                        )}

                        {/* Signatures */}
                        <div style={{ marginTop: 50, display: 'flex', justifyContent: 'space-between' }}>
                            {['Expéditeur', 'Transporteur', 'Destinataire'].map(role => (
                                <div key={role} style={{ textAlign: 'center', width: '28%' }}>
                                    <div style={{ height: 50, borderBottom: '1px solid #333', marginBottom: 8 }}></div>
                                    <div style={{ fontSize: 12, color: '#555' }}>{role}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
