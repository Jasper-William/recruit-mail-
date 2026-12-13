import { ConfirmClient, type ConfirmOtpType } from "./ConfirmClient";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES: readonly ConfirmOtpType[] = ["magiclink", "invite", "recovery", "email"];

/**
 * Invite confirm page. The server only renders the formal invite card —
 * it never verifies the token. Mailbox link scanners prefetch URLs, so
 * verification happens solely when the invitee clicks 「开始使用」 in the
 * client component. The token_hash is never logged.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  const type = ALLOWED_TYPES.includes(params.type as ConfirmOtpType)
    ? (params.type as ConfirmOtpType)
    : null;
  return <ConfirmClient tokenHash={tokenHash} type={type} />;
}
