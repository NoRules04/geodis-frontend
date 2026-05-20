import { useState, useEffect } from 'react';
import api from '../../services/api';
import { useFlash } from '../../context/FlashContext';
import Spinner from '../../components/Spinner';
import Pagination from '../../components/Pagination';

const FILTRES = [
    { key: 'a_placer', label: 'À placer',     bg: '#fff7ed', color: '#c2410c', icon: 'bi-hourglass-split' },
    { key: 'places',   label: 'Placés',       bg: '#f0fdf4', color: '#15803d', icon: 'bi-check2-circle'   },
    { key: 'tous',     label: 'Tous',         bg: '#f1f5f9', color: '#475569', icon: 'bi-list-ul'         },
];

const STATUT_CFG = {
    'EN_ATTENTE'  : { bg: '#fff7ed', color: '#c2410c', label: 'En attente' },
    'VALIDE'      : { bg: '#e0f2fe', color: '#0369a1', label: 'Validée'   },
    'MIS_EN_PLACE': { bg: '#f0fdf4', color: '#15803d', label: 'Mis en place' },
    'DISPONIBLE'  : { bg: '#f1f5f9', color: '#475569', label: 'Disponible'},
};

export default function MiseEnEmplacement() {
    const { flash } = useFlash();

    const [stocks,       setStocks]       = useState([]);
    const [emplacements, setEmplacements] = useState([]);
    const [loading,      setLoading]      = useState(true);
    const [total,        setTotal]        = useState(0);
    const [pages,        setPages]        = useState(1);
    const [page,         setPage]         = useState(1);
    const [perPage,      setPerPage]      = useState(20);
    const [search,       setSearch]       = useState('');
    const [filtre,       setFiltre]       = useState('a_placer');
    const [saving,       setSaving]       = useState(null);
    const [selected,     setSelected]     = useState({});   // { id_stock: id_emplacement }

    const load = async () => {
        setLoading(true);
        try {
            const r = await api.get('/api/stock_a_placer', {
                params: { page, per_page: perPage, search, filtre }
            });
            setStocks(r.data.items);
            setEmplacements(r.data.emplacements);
            setTotal(r.data.total);
            setPages(r.data.pages);
        } catch {
            flash('danger', 'Erreur de chargement');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, [page, perPage, search, filtre]);

    const affecter = async (id_stock) => {
        const id_emplacement = selected[id_stock];
        if (!id_emplacement) {
            flash('warning', 'Sélectionnez un emplacement');
            return;
        }
        setSaving(id_stock);
        try {
            await api.put(`/api/stock/${id_stock}/emplacement`, { id_emplacement: parseInt(id_emplacement) });
            flash('success', 'Emplacement affecté — statut MIS EN PLACE ✅');
            setSelected(prev => { const n = { ...prev }; delete n[id_stock]; return n; });
            load();
        } catch (err) {
            flash('danger', err.response?.data?.error || 'Erreur lors de l\'affectation');
        } finally {
            setSaving(null);
        }
    };

    const statutBadge = (statut) => {
        const cfg = STATUT_CFG[statut] || { bg: '#f1f5f9', color: '#475569', label: statut };
        return (
            <span className="badge" style={{ background: cfg.bg, color: cfg.color, fontSize: 11, padding: '4px 8px' }}>
                {cfg.label}
            </span>
        );
    };

    return (
        <>
            {/* En-tête */}
            <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                <div>
                    <h5 style={{ color: '#003087', marginBottom: 2 }}>
                        <i className="bi bi-geo-alt-fill me-2"></i>Mise en emplacement
                    </h5>
                    <span className="text-muted" style={{ fontSize: 13 }}>
                        Affectation physique des stocks validés
                    </span>
                </div>
                <div className="card border-0 shadow-sm px-4 py-2" style={{ borderRadius: 10 }}>
                    <div className="text-muted" style={{ fontSize: 11 }}>Total</div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#003087' }}>{total}</div>
                </div>
            </div>

            {/* Filtres + Recherche */}
            <div className="card border-0 shadow-sm mb-4 p-3" style={{ borderRadius: 12 }}>
                <div className="d-flex gap-2 mb-2 flex-wrap">
                    {FILTRES.map(f => (
                        <button key={f.key}
                                onClick={() => { setFiltre(f.key); setPage(1); }}
                                className="btn btn-sm"
                                style={{
                                    background: filtre === f.key ? f.color : f.bg,
                                    color: filtre === f.key ? '#fff' : f.color,
                                    border: `1px solid ${f.color}`,
                                    borderRadius: 20, fontWeight: filtre === f.key ? 600 : 400
                                }}>
                            <i className={`bi ${f.icon} me-1`}></i>{f.label}
                        </button>
                    ))}
                </div>
                <div className="input-group">
                    <span className="input-group-text bg-white border-end-0">
                        <i className="bi bi-search text-muted"></i>
                    </span>
                    <input type="text" value={search}
                           onChange={e => { setSearch(e.target.value); setPage(1); }}
                           className="form-control border-start-0"
                           placeholder="Rechercher (article, client...)" />
                    {search && (
                        <button className="btn btn-outline-secondary" onClick={() => setSearch('')}>
                            <i className="bi bi-x"></i>
                        </button>
                    )}
                </div>
            </div>

            {loading ? <Spinner /> : stocks.length === 0 ? (
                <div className="text-center text-muted py-5">
                    <i className="bi bi-geo-alt" style={{ fontSize: '3rem', opacity: 0.2, display: 'block' }}></i>
                    <p className="mt-2">Aucun stock {filtre === 'a_placer' ? 'à placer' : ''}</p>
                </div>
            ) : (
                <>
                    <div className="card border-0 shadow-sm mb-3" style={{ borderRadius: 12, overflow: 'hidden' }}>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="table table-sm mb-0 align-middle" style={{ fontSize: 13 }}>
                                <thead style={{ background: '#f8fafc' }}>
                                    <tr>
                                        <th className="ps-4 py-3 text-muted fw-semibold">Article</th>
                                        <th className="py-3 text-muted fw-semibold">Client</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 90 }}>Quantité</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 110 }}>Statut</th>
                                        <th className="py-3 text-muted fw-semibold text-center" style={{ width: 130 }}>Emplacement actuel</th>
                                        <th className="pe-4 py-3 text-muted fw-semibold" style={{ width: 260 }}>Affecter emplacement</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stocks.map(s => {
                                        const isSaving  = saving === s.id_stock;
                                        const placed    = s.statut === 'MIS_EN_PLACE';
                                        const emplSel   = selected[s.id_stock] || '';
                                        return (
                                            <tr key={s.id_stock}
                                                style={{
                                                    borderLeft: placed
                                                        ? '3px solid #16a34a'
                                                        : s.statut === 'VALIDE'
                                                            ? '3px solid #0369a1'
                                                            : '3px solid #f59e0b'
                                                }}>
                                                <td className="ps-4">
                                                    <div className="fw-semibold">{s.designation}</div>
                                                    <div className="text-muted" style={{ fontSize: 11 }}>
                                                        {s.code_barre && <span className="me-2"><i className="bi bi-upc me-1"></i>{s.code_barre}</span>}
                                                        {s.unite}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span style={{ fontWeight: 500 }}>{s.client_nom || '—'}</span>
                                                </td>
                                                <td className="text-center fw-bold" style={{ color: '#003087' }}>
                                                    {s.quantite}
                                                </td>
                                                <td className="text-center">
                                                    {statutBadge(s.statut)}
                                                </td>
                                                <td className="text-center">
                                                    {s.emplacement ? (
                                                        <span className="badge"
                                                              style={{ background: '#e8f0fe', color: '#003087', fontSize: 11 }}>
                                                            <i className="bi bi-geo-alt me-1"></i>{s.emplacement}
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted" style={{ fontSize: 11 }}>Non affecté</span>
                                                    )}
                                                </td>
                                                <td className="pe-4">
                                                    {placed ? (
                                                        <span className="text-success" style={{ fontSize: 12 }}>
                                                            <i className="bi bi-check2-circle me-1"></i>Mis en place
                                                        </span>
                                                    ) : (
                                                        <div className="d-flex gap-2 align-items-center">
                                                            <select
                                                                className="form-select form-select-sm"
                                                                style={{ borderRadius: 8, border: emplSel ? '2px solid #003087' : undefined }}
                                                                value={emplSel}
                                                                onChange={e => setSelected(prev => ({ ...prev, [s.id_stock]: e.target.value }))}>
                                                                <option value="">— Choisir —</option>
                                                                {emplacements.map(e => (
                                                                    <option key={e.id_emplacement} value={e.id_emplacement}>
                                                                        {e.code} ({e.zone})
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                className="btn btn-primary btn-sm fw-semibold"
                                                                style={{ borderRadius: 8, whiteSpace: 'nowrap' }}
                                                                disabled={isSaving || !emplSel}
                                                                onClick={() => affecter(s.id_stock)}>
                                                                {isSaving
                                                                    ? <span className="spinner-border spinner-border-sm" />
                                                                    : <><i className="bi bi-geo-alt-fill me-1"></i>Placer</>
                                                                }
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <Pagination
                        page={page} perPage={perPage} total={total} pages={pages}
                        onPageChange={setPage} onPerPageChange={setPerPage}
                    />
                </>
            )}
        </>
    );
}
