import { PageShell } from "@/components/layout/PageShell";
import { EmailAccountsClient } from "./EmailAccountsClient";

export const dynamic = "force-dynamic";

export default async function EmailAccountsPage() {
  return (
    <PageShell title="连接邮箱" description="连接你自己的发件邮箱。凭证只在服务端加密保存，绝不下发到浏览器。">
      <EmailAccountsClient />
    </PageShell>
  );
}
