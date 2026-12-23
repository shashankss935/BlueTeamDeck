import { ALERT_TEMPLATES } from '/home/z/my-project/src/lib/soc/shared/templates'
const keys = ['file-download-execute', 'rd-loader-tooling', 'coll-mailbox-rule', 'impact-security-tools-killed', 'impact-mass-encryption', 'helpdesk-social-reset', 'mailbox-forward-rule']
for (const k of keys) {
  const t = ALERT_TEMPLATES.find((t) => t.key === k)
  console.log(k, '-> weight:', t?.weight, 'difficulty:', (t as { difficulty?: string })?.difficulty)
}
