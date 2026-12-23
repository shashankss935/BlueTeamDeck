// ============================================================
// v213 (G3) — public certificate verification, BANK-FREE.
//
// Why this module exists: the /verify page is a SERVER component
// under src/app, and the U3 client-graph discipline bans any
// src/app module (outside /api) from reaching the exam banks.
// academy-user.ts imports the bank barrel (examById), so the verify
// view lives HERE instead — certificate row + holder name + the
// CLIENT-SAFE exam meta (ACADEMY_EXAM_META — zero questions).
// ============================================================
import { db } from '@/lib/db'
import { examMetaById } from '@/lib/soc/academy-exam-meta'

/** Public verification view — reads the holder row ONLY to render the
 *  name; never exposes the account's private progress. */
export async function verifyCertificate(credentialId: string) {
  const cert = await db.certificate.findUnique({ where: { id: credentialId } })
  if (!cert) return null
  const holder = await db.user.findUnique({ where: { id: cert.userId } })
  const meta = examMetaById(cert.examId)
  return {
    id: cert.id,
    name: cert.name,
    courseCode: cert.courseCode,
    score: cert.score,
    scaledScore: cert.scaledScore,
    issuedAt: cert.issuedAt,
    holder: holder?.displayName || holder?.username || null,
    examMeta: meta ? { name: meta.name, tier: meta.tier } : null,
  }
}
