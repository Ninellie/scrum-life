import { useTranslation } from "react-i18next"

export function WalletPage() {
  const { t } = useTranslation()

  return <h1 className="text-2xl font-medium">{t("nav.wallet")}</h1>
}
