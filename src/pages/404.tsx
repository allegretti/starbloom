import { useTranslation } from '@/i18n/I18nContext';

export default function Error() {
  const { t } = useTranslation();
  return <h1>{t('pages.notFound')}</h1>;
}
