import QRCode from 'react-qr-code';
import Barcode from 'react-barcode';

export default function QRLabelModal({ stock, onClose }) {
    if (!stock) return null;

    const qrData = JSON.stringify({
        T: 'G',
        I: stock.id_stock,
        A: stock.designation,
        C: stock.client_nom,
        Q: stock.quantite,
        U: stock.unite,
        L: stock.emplacement,
        D: stock.date_entree,
        P: stock.total_colis,
        F: stock.num_facture,
        K: stock.categorie,
    });

    // Valeur du code-barres : code_barre article si dispo, sinon ID stock
    const barcodeValue = stock.code_barre || `GEO-${stock.id_stock}`;

    return (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)', zIndex: 2000 }}>
            <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: 440 }}>
                <div className="modal-content" style={{ borderRadius: 14 }}>
                    <div className="modal-header border-0 pb-0 no-print">
                        <h6 className="modal-title fw-bold" style={{ color: '#003087' }}>
                            <i className="bi bi-qr-code me-2"></i>Étiquette Colis
                        </h6>
                        <button className="btn-close" onClick={onClose}></button>
                    </div>

                    <div className="modal-body text-center" id="qr-print-zone">
                        <div style={{
                            border: '2px solid #003087',
                            borderRadius: 12,
                            padding: '16px',
                            background: '#fff'
                        }}>
                            {/* En-tête */}
                            <div className="fw-bold mb-1" style={{ color: '#003087', fontSize: 13, letterSpacing: 1 }}>
                                GEODIS — Étiquette Colis
                            </div>
                            <hr style={{ margin: '8px 0', borderColor: '#003087' }} />

                            {/* QR code + infos côte à côte */}
                            <div className="d-flex gap-3 align-items-start mb-2">
                                <div style={{ flexShrink: 0 }}>
                                    <QRCode
                                        value={qrData}
                                        size={130}
                                        level="M"
                                        style={{ borderRadius: 4 }}
                                    />
                                </div>
                                <table style={{ width: '100%', fontSize: 12, textAlign: 'left', borderCollapse: 'collapse' }}>
                                    <tbody>
                                        <tr>
                                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5, whiteSpace: 'nowrap', verticalAlign: 'top' }}>Article :</td>
                                            <td style={{ fontWeight: 700, paddingBottom: 5 }}>{stock.designation}</td>
                                        </tr>
                                        <tr>
                                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5, verticalAlign: 'top' }}>Client :</td>
                                            <td style={{ fontWeight: 600, paddingBottom: 5 }}>{stock.client_nom}</td>
                                        </tr>
                                        {stock.categorie && (
                                            <tr>
                                                <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5 }}>Catégorie :</td>
                                                <td style={{ paddingBottom: 5 }}>{stock.categorie}</td>
                                            </tr>
                                        )}
                                        <tr>
                                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5 }}>Quantité :</td>
                                            <td style={{ fontWeight: 700, color: '#003087', paddingBottom: 5 }}>
                                                {stock.quantite} {stock.unite}
                                                {stock.total_colis > 0 ? ` / ${stock.total_colis} colis` : ''}
                                            </td>
                                        </tr>
                                        <tr>
                                            <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5 }}>Empl. :</td>
                                            <td style={{ paddingBottom: 5 }}>
                                                <span style={{ background: '#e8f0fe', color: '#003087', padding: '1px 6px', borderRadius: 4, fontWeight: 700, fontSize: 13 }}>
                                                    {stock.emplacement}
                                                </span>
                                            </td>
                                        </tr>
                                        {stock.date_entree && (
                                            <tr>
                                                <td style={{ color: '#666', paddingRight: 6, paddingBottom: 5 }}>Entrée :</td>
                                                <td style={{ paddingBottom: 5 }}>{stock.date_entree}</td>
                                            </tr>
                                        )}
                                        {stock.num_facture && (
                                            <tr>
                                                <td style={{ color: '#666', paddingRight: 6 }}>Facture :</td>
                                                <td>{stock.num_facture}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Séparateur */}
                            <hr style={{ margin: '8px 0', borderStyle: 'dashed', borderColor: '#ccc' }} />

                            {/* Code-barres 1D */}
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                                <Barcode
                                    value={barcodeValue}
                                    format="CODE128"
                                    width={1.4}
                                    height={45}
                                    fontSize={11}
                                    margin={0}
                                    displayValue={true}
                                />
                            </div>

                            <div style={{ marginTop: 6, fontSize: 10, color: '#999' }}>
                                Stock #{stock.id_stock} · Scannez avec l'app GEODIS
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer border-0 pt-0 no-print">
                        <button className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                            Fermer
                        </button>
                        <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
                            <i className="bi bi-printer me-1"></i>Imprimer
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
