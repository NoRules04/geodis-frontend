import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function RapportsIndex() {
    const { t } = useTranslation();
    const cards = [
        {
            to: '/rapports/receptions',
            icon: 'bi-truck',
            title: t('rapports.receptions'),
            color: '#003087',
            bg: '#e8f0fe',
            btn: 'btn-primary',
            text: t('rapports.receptionsText')
        },
        {
            to: '/rapports/stock',
            icon: 'bi-archive',
            title: t('rapports.stock'),
            color: '#0f5132',
            bg: '#d1e7dd',
            btn: 'btn-success',
            text: t('rapports.stockText')
        },
        {
            to: '/rapports/transferts',
            icon: 'bi-arrow-left-right',
            title: t('rapports.transferts'),
            color: '#856404',
            bg: '#fff3cd',
            btn: 'btn-warning',
            text: t('rapports.transfertsText')
        }
    ];

    return (
        <div className="row g-4">
            {cards.map((c) => (
                <div key={c.to} className="col-md-4">
                    <div className="card hover-card h-100">
                        <div className="card-body p-4 text-center">
                            <div style={{
                                width: 64, height: 64, borderRadius: 16,
                                background: c.bg, color: c.color,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 28, margin: '0 auto 16px'
                            }}>
                                <i className={`bi ${c.icon}`}></i>
                            </div>
                            <h5 style={{ color: c.color }}>{c.title}</h5>
                            <p className="text-muted" style={{ fontSize: 13 }}>{c.text}</p>
                            <Link to={c.to} className={`btn ${c.btn} w-100 mt-3`}>
                                <i className="bi bi-eye"></i> {t('rapports.view')}
                            </Link>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
