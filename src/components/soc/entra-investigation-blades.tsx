'use client'

// ============================================================
// Microsoft Entra ID Admin Center — Authentic User Blade Views
//   • Properties (all Entra user attributes + proxyAddresses +
//     extensionAttributes + assignedPlans + Hybrid AD Connect)
//   • Org & Peers (click Manager / Direct Reports / Peers)
//   • Roles, PIM Activation History & Azure RBAC Assignments
//   • Groups (Direct / Transitive / Dynamic) & Admin Units
//   • Enterprise Applications (SSO assignments)
//   • Devices (OS build, BitLocker, Defender EDR, LAPS)
//   • Authentication Methods (Per-user MFA, SSPR, Passwordless)
//   • Live Containment Impact Simulator (active sessions +
//     surviving OAuth offline_access grants warning)
// Strictly uses sd-* tokens (zero hardcoded hex) & guided={false}.
// ============================================================

import {
  CheckCircle2, Globe, KeyRound, Laptop, Layers, Lock,
  ShieldAlert, ShieldCheck, Smartphone, Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENTRA_CONTAINMENT_ACTIONS,
  simulateContainmentState,
  type EntraInvestigationDossier,
  type EntraNamedLocation,
  type EntraTenantPosture,
} from '@/lib/soc/shared/entra-investigation'
import { CopyMini, fmtUtc } from './entra-investigation-views'
import { EntraOwnedAppsCard } from './entra-investigation-hunt'

export function EntraPropertiesBlade({ profile }: { profile: EntraInvestigationDossier['profile'] }) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Identity &amp; Directory Properties (entra.microsoft.com)
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Display name', profile.displayName, false],
            ['User principal name', profile.userPrincipalName, true],
            ['Object ID', profile.objectId, true],
            ['User type / Creation', `${profile.userType} · ${profile.creationType}`, false],
            ['Employee ID / Type', `${profile.employeeId} · ${profile.employeeType}`, false],
            ['Company / Language', `${profile.companyName} · ${profile.preferredLanguage}`, false],
            ['Business phone', profile.businessPhones[0] ?? '—', true],
            ['Mobile phone', profile.mobilePhone, true],
            ['Usage location', profile.usageLocation, true],
            ['Account created', fmtUtc(profile.createdDateTime), true],
            ['Password last set', fmtUtc(profile.lastPasswordChangeDateTime), true],
            ['signInSessionsValidFrom', fmtUtc(profile.signInSessionsValidFromDateTime), true],
          ].map(([k, v, mono]) => (
            <div key={String(k)} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2">
              <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">{k}</div>
              <div className="mt-0.5 flex items-center justify-between gap-1">
                <div className={cn('truncate text-[11px] text-sd-ink', mono && 'font-mono text-[10px]')} title={String(v)}>
                  {v}
                </div>
                {k === 'Object ID' || k === 'User principal name' ? <CopyMini text={String(v)} label="Copy" /> : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            Proxy Addresses &amp; Extension Attributes
          </div>
          <div className="space-y-1 font-mono text-[10px]">
            {profile.proxyAddresses.map((p) => (
              <div key={p} className="flex items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2 py-1 text-sd-ink">
                <span className="truncate">{p}</span>
                <CopyMini text={p} label="Copy" />
              </div>
            ))}
          </div>
          <div className="mt-2.5 space-y-1">
            {profile.extensionAttributes.map((attr) => (
              <div key={attr.key} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/30 px-2 py-1 text-[10.5px]">
                <span className="font-mono text-[9.5px] text-sd-sec-dim">{attr.key}</span>
                <span className="font-mono text-[10px] font-medium text-sd-ink">{attr.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            On-Premises Hybrid Sync (Entra Connect)
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
            {[
              ['Sync status', profile.hybridSync.syncHealth],
              ['AD domain', profile.hybridSync.adDomain],
              ['SAM account', profile.onPremisesSamAccountName],
              ['Kerberos enc.', profile.hybridSync.kerberosEncryption],
              ['Last DirSync', fmtUtc(profile.hybridSync.lastDirSyncTime)],
              ['Account age', `${profile.hybridSync.onPremAccountAgeDays}d`],
            ].map(([k, v]) => (
              <div key={k} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2">
                <div className="font-mono text-[9px] uppercase text-sd-sec-dim">{k}</div>
                <div className="mt-0.5 truncate font-mono text-[10px] text-sd-ink" title={v}>{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-2 space-y-1 rounded border border-sd-line-soft bg-sd-surface2/30 px-2 py-1.5 font-mono text-[9.5px] text-sd-sec-mid">
            <div className="flex items-center justify-between gap-2"><span className="truncate" title={profile.onPremisesSid}>SID: {profile.onPremisesSid}</span><CopyMini text={profile.onPremisesSid} label="SID" /></div>
            <div className="flex items-center justify-between gap-2"><span className="truncate" title={profile.hybridSync.onPremisesImmutableId}>ImmutableId: {profile.hybridSync.onPremisesImmutableId}</span><CopyMini text={profile.hybridSync.onPremisesImmutableId} label="ID" /></div>
            <div className="truncate" title={profile.hybridSync.adUserAccountControl}>UAC: {profile.hybridSync.adUserAccountControl}</div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Licenses &amp; Assigned Service Plans ({profile.assignedPlans.length})
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {profile.assignedLicenses.map((l) => (
            <span key={l} className="rounded border border-sd-line bg-sd-surface2 px-2 py-0.5 font-mono text-[10px] text-sd-ink">{l}</span>
          ))}
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {profile.assignedPlans.map((p) => (
            <div key={p.service} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2 text-[10.5px]">
              <div className="font-medium text-sd-ink">{p.plan}</div>
              <div className={cn('mt-0.5 font-mono text-[9.5px]', p.capabilityStatus === 'Enabled' ? 'text-sd-mint-text' : 'text-sd-sevmed')}>
                {p.service} · {p.capabilityStatus}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function EntraOrgBlade({
  profile,
  onInspectUser,
}: {
  profile: EntraInvestigationDossier['profile']
  onInspectUser: (username: string, displayName: string) => void
}) {
  const sections: Array<{ title: string; people: Array<{ displayName: string; upn: string; title: string; department: string }> }> = [
    { title: 'Manager', people: [{ displayName: profile.manager, upn: profile.managerUpn, title: 'Line Manager', department: profile.department }] },
    { title: `Direct Reports (${profile.directReports.length})`, people: profile.directReports },
    { title: `Department Peers (${profile.peers.length})`, people: profile.peers },
  ]
  return (
    <div className="space-y-3">
      {sections.map((sec) => (
        <div key={sec.title} className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            <Users className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> {sec.title}
          </div>
          {!sec.people.length ? (
            <p className="text-[11px] text-sd-sec-mid">No direct reports assigned in directory.</p>
          ) : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {sec.people.map((person) => (
                <div key={person.upn} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-sd-ink">{person.displayName}</div>
                    <div className="truncate font-mono text-[9.5px] text-sd-sec-mid">{person.upn} · {person.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectUser(person.upn, person.displayName)}
                    className="shrink-0 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
                  >
                    Inspect user
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function EntraRolesBlade({ profile }: { profile: EntraInvestigationDossier['profile'] }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            <ShieldAlert className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Entra Directory Roles &amp; PIM ({profile.roles.length})
          </div>
          <ul className="space-y-1.5">
            {profile.roles.map((r) => (
              <li key={r.roleName} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
                <div>
                  <div className="font-medium text-sd-ink">{r.roleName}</div>
                  <div className="font-mono text-[9.5px] text-sd-sec-mid">scope: {r.scope} · last active {fmtUtc(r.lastActivated)}</div>
                </div>
                <span className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                  r.privileged ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed' : 'border-sd-line bg-sd-surface text-sd-sec-mid',
                )}>
                  {r.assignmentType}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            <Layers className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Azure RBAC Role Assignments ({profile.azureRbacAssignments.length})
          </div>
          <ul className="space-y-1.5">
            {profile.azureRbacAssignments.map((r) => (
              <li key={`${r.roleDefinitionName}-${r.scope}`} className="rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sd-ink">{r.roleDefinitionName}</span>
                  <span className="font-mono text-[9px] uppercase text-sd-sec-mid">{r.assignmentType} · {r.inherited ? 'Inherited' : 'Direct'}</span>
                </div>
                <div className="mt-0.5 break-all font-mono text-[9.5px] text-sd-sec-dim">{r.scopeLevel}: {r.scope}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          PIM Activation History ({profile.pimHistory.length})
        </div>
        {!profile.pimHistory.length ? (
          <p className="text-[11px] text-sd-sec-mid">No recent Privileged Identity Management activations recorded for this identity.</p>
        ) : (
          <div className="space-y-1.5">
            {profile.pimHistory.map((h, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
                <div>
                  <span className="font-semibold text-sd-ink">{h.roleName}</span>
                  <span className="ml-2 font-mono text-[9.5px] text-sd-sec-mid">{h.action} · {h.duration} · ticket {h.justificationTicket}</span>
                </div>
                <span className="font-mono text-[9.5px] text-sd-sec-dim">{fmtUtc(h.requestedAt)} · approver: {h.approver}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function EntraGroupsBlade({ profile }: { profile: EntraInvestigationDossier['profile'] }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Group Memberships ({profile.groups.length}) — Direct &amp; Transitive
        </div>
        <ul className="space-y-1.5">
          {profile.groups.map((g) => (
            <li key={g.name} className="rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-sd-ink">{g.name}</span>
                <span className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                  g.privileged ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed' : 'border-sd-line text-sd-sec-mid',
                )}>
                  {g.membershipSource}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-sd-sec-mid">{g.type} · {g.purpose}</div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Administrative Units ({profile.administrativeUnits.length})
        </div>
        <ul className="space-y-1.5">
          {profile.administrativeUnits.map((au) => (
            <li key={au.name} className="rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-sd-ink">{au.name}</span>
                <span className="font-mono text-[9px] uppercase text-sd-sec-dim">{au.membershipType}</span>
              </div>
              <div className="mt-0.5 text-[10px] text-sd-sec-mid">Scope: {au.scope}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function EntraAppsBlade({
  profile,
  ownedApps,
  guided = true,
}: {
  profile: EntraInvestigationDossier['profile']
  ownedApps?: EntraInvestigationDossier['ownedApps']
  guided?: boolean
}) {
  return (
    <div className="space-y-3">
    <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
      <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
        Assigned Enterprise Applications ({profile.appAssignments.length})
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[11px]">
          <thead className="border-b border-sd-line font-mono text-[9.5px] uppercase text-sd-sec-dim">
            <tr>
              <th className="py-1.5 pr-3">Application</th>
              <th className="py-1.5 pr-3">SSO Mode</th>
              <th className="py-1.5 pr-3">App Role</th>
              <th className="py-1.5 pr-3">Publisher</th>
              <th className="py-1.5">Last Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sd-line-soft">
            {profile.appAssignments.map((app) => (
              <tr key={app.appId}>
                <td className="py-1.5 pr-3">
                  <div className="font-semibold text-sd-ink">{app.displayName}</div>
                  <div className="font-mono text-[9px] text-sd-sec-dim">{app.appId}</div>
                </td>
                <td className="py-1.5 pr-3 font-mono text-[10px] text-sd-sec-strong">{app.ssoMode}</td>
                <td className="py-1.5 pr-3 text-sd-ink">{app.role}</td>
                <td className="py-1.5 pr-3 text-sd-sec-mid">{app.publisher}</td>
                <td className="py-1.5 font-mono text-[10px] text-sd-sec-dim">{fmtUtc(app.lastAccess)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
    {ownedApps ? <EntraOwnedAppsCard ownedApps={ownedApps} guided={guided} /> : null}
    </div>
  )
}

export function EntraDevicesBlade({ profile }: { profile: EntraInvestigationDossier['profile'] }) {
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
        <Laptop className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Registered &amp; Managed Devices ({profile.devices.length})
      </div>
      <div className="space-y-2">
        {profile.devices.map((d) => (
          <div key={d.deviceId} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-semibold text-sd-ink">{d.displayName}</span>
                <span className="ml-2 font-mono text-[9.5px] text-sd-sec-mid">{d.os} ({d.osVersion})</span>
              </div>
              <span className={cn('font-mono text-[9.5px] font-semibold uppercase', d.isCompliant ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>
                {d.isCompliant ? 'Compliant' : 'Non-compliant'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[9.5px]">
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-sd-ink">{d.trustType}</span>
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-sd-sec-strong">MDM: {d.mdm}</span>
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-sd-sec-strong">BitLocker: {d.bitLockerEscrowed ? 'Escrowed' : 'N/A'}</span>
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-sd-sec-strong">Defender EDR: {d.defenderOnboarded ? 'Onboarded' : 'Missing'}</span>
              <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 text-sd-sec-strong">LAPS: {d.lapsEnabled ? 'Enabled' : 'N/A'}</span>
            </div>
            <div className="mt-1 font-mono text-[9px] text-sd-sec-dim">
              DeviceId: {d.deviceId} · Registered {fmtUtc(d.registeredDateTime)} · Last activity {fmtUtc(d.lastActivity)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function EntraAuthMethodsBlade({ profile }: { profile: EntraInvestigationDossier['profile'] }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Per-user MFA', profile.perUserMfaState],
          ['SSPR Registered', profile.ssprRegistered ? 'Yes (Capable)' : 'No'],
          ['Passwordless', profile.passwordlessCapable ? 'Capable' : 'Not configured'],
          ['System-preferred MFA', profile.systemPreferredMfa],
        ].map(([k, v]) => (
          <div key={k} className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.06em] text-sd-sec-dim">{k}</div>
            <div className="mt-0.5 truncate text-[11px] font-semibold text-sd-ink" title={v}>{v}</div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          <Smartphone className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Usable Authentication Methods ({profile.mfaMethods.length})
        </div>
        <ul className="space-y-1.5">
          {profile.mfaMethods.map((m) => (
            <li key={m.method} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sd-ink">{m.method}{m.isDefault ? ' (default)' : ''}</span>
                <span className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                  m.phishingResistant
                    ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'
                    : m.state === 'Weak / Legacy'
                      ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed'
                      : 'border-sd-line bg-sd-surface text-sd-sec-mid',
                )}>
                  {m.phishingResistant ? 'Phishing-resistant' : m.state}
                </span>
              </div>
              <div className="mt-0.5 text-[10.5px] text-sd-sec-mid">{m.detail}</div>
              <div className="mt-0.5 font-mono text-[9px] text-sd-sec-dim">Last used: {fmtUtc(m.lastUsed)}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function EntraNamedLocationsCard({
  namedLocations,
  tenantPosture,
}: {
  namedLocations: EntraNamedLocation[]
  tenantPosture: EntraTenantPosture
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          <Globe className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Conditional Access Named Locations
        </div>
        <ul className="space-y-1.5">
          {namedLocations.map((n) => (
            <li key={n.id} className="rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-sd-ink">{n.name}</span>
                <span className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                  n.matchedCurrentIp ? 'border-sd-cobalt/40 bg-sd-cobalt/12 text-sd-cobalt-text' : 'border-sd-line text-sd-sec-dim',
                )}>
                  {n.matchedCurrentIp ? 'Matches alert IP' : n.trusted ? 'Trusted' : 'Untrusted'}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">{n.kind}: {n.definition}</div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          <ShieldCheck className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Tenant Security Posture
        </div>
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[9.5px]">
          {[
            ['Tenant ID', tenantPosture.tenantId.slice(0, 18) + '…'],
            ['Security Defaults', tenantPosture.securityDefaults ? 'Enabled' : 'Disabled (CA used)'],
            ['Legacy Auth', tenantPosture.legacyAuthBlocked ? 'Blocked' : 'Allowed'],
            ['CAE Tenant', tenantPosture.caeTenantEnabled ? 'Enabled' : 'Disabled'],
            ['Risky Sign-In CA', tenantPosture.riskySignInPolicy],
            ['Session Lifetime', tenantPosture.defaultSessionLifetime],
          ].map(([k, v]) => (
            <div key={k} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2">
              <div className="text-[8.5px] uppercase text-sd-sec-dim">{k}</div>
              <div className="mt-0.5 truncate text-sd-ink" title={v}>{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded border border-sd-line-soft bg-sd-surface2/30 px-2 py-1 text-[10px] text-sd-sec-mid">
          User consent: <span className="text-sd-ink">{tenantPosture.userConsentPolicy}</span>
        </div>
      </div>
    </div>
  )
}

export function EntraContainmentBlade({
  dossier,
  checkedContain,
  onToggle,
  guided,
}: {
  dossier: EntraInvestigationDossier
  checkedContain: Set<string>
  onToggle: (id: string) => void
  guided: boolean
}) {
  const outcome = simulateContainmentState(dossier, checkedContain)

  return (
    <div className="space-y-3">
      {/* Live simulated tenant outcome banner */}
      <div className="rounded-lg border border-sd-cobalt/35 bg-sd-cobalt/5 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-sd-cobalt-text">
          <span className="inline-flex items-center gap-1.5"><Lock className="h-3.5 w-3.5" aria-hidden /> Live Containment State Preview (SIMULATED — no tenant mutations)</span>
          <span>{checkedContain.size}/{ENTRA_CONTAINMENT_ACTIONS.length} applied</span>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10px]">
          <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">accountEnabled</div>
            <div className={cn('font-semibold', outcome.accountEnabled ? 'text-sd-mint-text' : 'text-sd-sevcrit')}>{String(outcome.accountEnabled)}</div>
          </div>
          <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">userRiskState</div>
            <div className="truncate font-semibold text-sd-ink">{outcome.userRiskState}</div>
          </div>
          <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">Sessions Invalidated</div>
            <div className="font-semibold text-sd-ink">{outcome.invalidatedSessionIds.length}/{dossier.activeSessions.filter((s) => s.status === 'active').length} active</div>
          </div>
          <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">OAuth Surviving</div>
            <div className={cn('font-semibold', outcome.survivingOAuthGrants.length ? 'text-sd-sevcrit' : 'text-sd-mint-text')}>
              {outcome.survivingOAuthGrants.length} high-risk grant(s)
            </div>
          </div>
        </div>
        {outcome.notes.length ? (
          <ul className="mt-2 space-y-1 text-[10.5px] text-sd-ink">
            {outcome.notes.map((n, i) => (
              <li key={i} className="flex gap-1.5">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sd-cobalt" aria-hidden />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Active Sessions table reflecting simulated revocation */}
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          <KeyRound className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Active Sessions ({dossier.activeSessions.length})
        </div>
        <div className="space-y-1.5">
          {dossier.activeSessions.map((s) => {
            const simRevoked = outcome.invalidatedSessionIds.includes(s.id)
            return (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-sd-ink">{s.id}</span>
                  <span className="ml-2 text-sd-sec-mid">{s.app} · {s.device} ({s.ip}, {s.geo})</span>
                </div>
                <span className={cn(
                  'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase font-semibold',
                  simRevoked ? 'border-sd-sevcrit/40 bg-sd-sevcrit/10 text-sd-sevcrit' : s.status === 'active' ? 'border-sd-mint/40 text-sd-mint-text' : 'border-sd-line text-sd-sec-dim',
                )}>
                  {simRevoked ? 'Sim Revoked (CAE 60–90s)' : s.status}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Action toggles */}
      <div className="space-y-1.5 rounded-lg border border-sd-line bg-sd-surface p-3">
        {ENTRA_CONTAINMENT_ACTIONS.map((c) => {
          const checked = checkedContain.has(c.id)
          return (
            <label
              key={c.id}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded border p-2.5 text-[11px]',
                checked ? 'border-sd-cobalt/50 bg-sd-cobalt/5' : 'border-sd-line-soft bg-sd-surface2/40',
              )}
            >
              <input type="checkbox" checked={checked} onChange={() => onToggle(c.id)} className="mt-0.5 h-3.5 w-3.5" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sd-ink">{c.action}</span>
                  <span className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase',
                    c.reversibility === 'reversible'
                      ? 'border-sd-mint/40 text-sd-mint-text'
                      : c.reversibility === 'high-impact'
                        ? 'border-sd-sevcrit/40 text-sd-sevcrit'
                        : 'border-sd-sevmed/40 text-sd-sevmed',
                  )}>
                    {c.reversibility}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">Propagation: {c.propagation}</div>
                <p className="mt-0.5 text-[10.5px] text-sd-ink">{c.impact}</p>
                {guided ? <p className="mt-0.5 text-[10px] text-sd-sec-mid">Prerequisite: {c.prerequisite}</p> : null}
              </div>
            </label>
          )
        })}
      </div>
    </div>
  )
}
