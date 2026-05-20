import { useTranslation } from 'react-i18next';

export default function Spinner() {
    const { t } = useTranslation();

    return (
        <div className="text-center mt-5">
            <div className="spinner-border" role="status">
                <span className="visually-hidden">{t('common.loading')}</span>
            </div>
            <p className="mt-2">{t('common.loading')}</p>
        </div>
    );
}
