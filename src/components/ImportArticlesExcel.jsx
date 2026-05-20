import { useState } from 'react';
import * as XLSX from 'xlsx';

// Colonnes reconnues dans le fichier Excel (variantes acceptées)
const COL = {
    code_barre:       ['code barre', 'code_barre', 'codebarre', 'barcode', 'ean', 'upc'],
    designation:      ['designation', 'désignation', 'article', 'libelle', 'libellé', 'nom article', 'produit'],
    quantite:         ['quantite', 'quantité', 'qte', 'qté', 'qty', 'quantity'],
    prix_unitaire:    ['prix unitaire', 'prix_unitaire', 'prix', 'pu', 'unit price', 'price'],
    date_fabrication: ['date fabrication', 'date_fabrication', 'fab', 'fabrication'],
    date_expiration:  ['date expiration', 'date_expiration', 'expiration', 'dlc', 'dluo', 'expiry'],
};

function normalise(s) {
    return String(s || '').toLowerCase().trim();
}

function detectCol(headers, variants) {
    return headers.findIndex(h => variants.includes(normalise(h)));
}

function excelDateToStr(val) {
    if (!val) return '';
    if (val instanceof Date) {
        return val.toISOString().slice(0, 10);
    }
    if (typeof val === 'number') {
        const d = XLSX.SSF.parse_date_code(val);
        if (d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
    }
    return String(val);
}

export default function ImportArticlesExcel({ articles, onImport, onClose }) {
    const [fileName, setFileName]   = useState('');
    const [headers, setHeaders]     = useState([]);
    const [rawRows, setRawRows]     = useState([]);   // toutes les colonnes brutes
    const [parsed, setParsed]       = useState([]);   // articles parsés avec matching
    const [error, setError]         = useState('');

    const handleFile = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setError('');
        setFileName(file.name);

        try {
            const buf = await file.arrayBuffer();
            const wb  = XLSX.read(buf, { type: 'array', cellDates: true });
            const ws  = wb.Sheets[wb.SheetNames[0]];
            const all = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

            if (all.length < 2) {
                setError('Le fichier est vide ou ne contient qu\'une seule ligne.');
                return;
            }

            const hdrs = all[0].map(String);
            const dataRows = all.slice(1).filter(r => r.some(c => c !== ''));
            setHeaders(hdrs);
            setRawRows(dataRows);

            // Détecter les colonnes
            const idx = {
                code_barre:       detectCol(hdrs, COL.code_barre),
                designation:      detectCol(hdrs, COL.designation),
                quantite:         detectCol(hdrs, COL.quantite),
                prix_unitaire:    detectCol(hdrs, COL.prix_unitaire),
                date_fabrication: detectCol(hdrs, COL.date_fabrication),
                date_expiration:  detectCol(hdrs, COL.date_expiration),
            };

            const result = dataRows.map(row => {
                const cb  = idx.code_barre  >= 0 ? String(row[idx.code_barre] || '').trim()  : '';
                const des = idx.designation >= 0 ? String(row[idx.designation] || '').trim() : '';

                // Chercher l'article correspondant
                let matched = null;
                if (cb)  matched = articles.find(a => String(a.code_barre || '').trim() === cb);
                if (!matched && des)
                    matched = articles.find(a => normalise(a.designation) === normalise(des));

                return {
                    id_article:       matched?.id_article || '',
                    designation:      matched?.designation || des || cb || '?',
                    code_barre:       cb,
                    quantite:         parseInt(idx.quantite >= 0 ? row[idx.quantite] : 1)  || 1,
                    prix_unitaire:    parseFloat(idx.prix_unitaire >= 0 ? row[idx.prix_unitaire] : 0) || 0,
                    date_fabrication: excelDateToStr(idx.date_fabrication >= 0 ? row[idx.date_fabrication] : ''),
                    date_expiration:  excelDateToStr(idx.date_expiration  >= 0 ? row[idx.date_expiration]  : ''),
                    _matched:         !!matched,
                };
            });

            setParsed(result);
        } catch {
            setError('Erreur lors de la lecture du fichier Excel.');
        }
    };

    const nonMatchés = parsed.filter(r => !r._matched).length;
    const matchés    = parsed.filter(r => r._matched).length;

    const handleConfirm = () => {
        if (parsed.length === 0) return;
        onImport(parsed, rawRows, headers);
        onClose();
    };

    return (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }}
             onClick={onClose}>
            <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
                 onClick={e => e.stopPropagation()}>
                <div className="modal-content" style={{ borderRadius: 14 }}>

                    <div className="modal-header border-0">
                        <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                            <i className="bi bi-file-earmark-excel me-2" style={{ color: '#16a34a' }}></i>
                            Importer les articles depuis Excel
                        </h6>
                        <button className="btn-close" onClick={onClose}></button>
                    </div>

                    <div className="modal-body px-4 pb-4">

                        {/* Sélection fichier */}
                        <div className="mb-3">
                            <label className="form-label fw-semibold" style={{ fontSize: 13 }}>
                                Fichier Excel (.xlsx / .xls)
                            </label>
                            <input type="file" accept=".xlsx,.xls"
                                   onChange={handleFile}
                                   className="form-control" />
                            {fileName && (
                                <small className="text-muted mt-1 d-block">
                                    <i className="bi bi-file-earmark-check text-success me-1"></i>{fileName}
                                </small>
                            )}
                        </div>

                        {/* Colonnes attendues */}
                        <div className="alert py-2 px-3 mb-3"
                             style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 8, fontSize: 12 }}>
                            <strong>Colonnes reconnues :</strong>{' '}
                            Désignation, Code barre, Quantité, Prix unitaire, Date fabrication, Date expiration
                            <span className="text-muted ms-2">(les noms de colonnes exacts ne sont pas obligatoires)</span>
                        </div>

                        {error && (
                            <div className="alert alert-danger py-2" style={{ borderRadius: 8, fontSize: 13 }}>
                                <i className="bi bi-exclamation-triangle me-1"></i>{error}
                            </div>
                        )}

                        {/* Résumé */}
                        {parsed.length > 0 && (
                            <div className="mb-3">
                                <span className="badge px-3 py-2" style={{ background: '#f0fdf4', color: '#15803d', fontSize: 12 }}>
                                    <i className="bi bi-check-circle me-1"></i>{parsed.length} ligne{parsed.length > 1 ? 's' : ''} détectée{parsed.length > 1 ? 's' : ''}
                                </span>
                            </div>
                        )}

                        {/* Tableau brut du fichier Excel */}
                        {rawRows.length > 0 && (
                            <>
                                <h6 className="fw-semibold mb-2" style={{ color: '#003087', fontSize: 13 }}>
                                    <i className="bi bi-table me-1"></i>Contenu du fichier ({rawRows.length} ligne{rawRows.length > 1 ? 's' : ''})
                                </h6>
                                <div style={{ overflowX: 'auto', maxHeight: 350 }}>
                                    <table className="table table-sm table-bordered mb-0" style={{ fontSize: 12 }}>
                                        <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
                                            <tr>
                                                <th style={{ width: 32 }}>#</th>
                                                {headers.map((h, i) => (
                                                    <th key={i} style={{ whiteSpace: 'nowrap' }}>{h || `Col ${i+1}`}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rawRows.map((row, ri) => (
                                                <tr key={ri}>
                                                    <td className="text-muted text-center">{ri + 1}</td>
                                                    {headers.map((_, ci) => (
                                                        <td key={ci} style={{ whiteSpace: 'nowrap', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {row[ci] !== '' && row[ci] != null ? String(row[ci]) : <span className="text-muted">—</span>}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="modal-footer border-0">
                        <button className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                            Annuler
                        </button>
                        <button className="btn btn-success btn-sm"
                                disabled={parsed.length === 0}
                                onClick={handleConfirm}>
                            <i className="bi bi-check-circle me-1"></i>
                            Importer {parsed.length} ligne{parsed.length > 1 ? 's' : ''}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
