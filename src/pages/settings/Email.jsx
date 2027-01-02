// Settings › Email — whether the server can send email, and a test send.
// Every email the server sends goes through Resend (services/mailer.js):
// sign-up and password-reset codes, church approvals and rejections, payment
// receipts and bank-transfer emails. The key and sender are server settings
// (RESEND_API_KEY, MAIL_FROM), so this page checks them but can't change them.
// Backend: GET/POST /api/admin/mail-test (routes/churchAdmin.js).
import { useMemo } from 'react';
import { useAuth } from '../../auth.jsx';
import { makeReq } from '../../api.js';
import { useToast } from '../../components/Toast.jsx';
import SettingsCard from '../../components/ui/SettingsCard.jsx';
import { MailPanel, useMailProbe } from '../../components/MailHealth.jsx';

export default function Email() {
  const { api, key } = useAuth();
  const req = useMemo(() => makeReq(api, key), [api, key]);
  const toast = useToast();
  const mail = useMailProbe(req);

  return (
    <SettingsCard id="email" title="Email sending"
      description="Sign-up and password codes, church and teacher approvals, church rejections, payment receipts and bank-transfer emails all go out through Resend. If this check fails, none of them arrive."
      footerNote="The Resend key and the sender address are set on the server (RESEND_API_KEY and MAIL_FROM), not here.">
      <MailPanel mail={mail} req={req} toast={toast} />
    </SettingsCard>
  );
}
