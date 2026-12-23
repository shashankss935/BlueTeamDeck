// ============================================================
// U3 (v211.2) — CLIENT-SAFE static cert-readiness list.
//
// certReadinessList() in academy-cert-readiness.ts builds every
// cert's practice paper from the REAL exam banks just to count the
// questions — importing it from a client component (cert-drills.tsx
// did) pulls ALL 780 bank questions with answers + explanations
// into the client bundle.
//
// This static mirror carries the same metadata with ZERO bank
// imports. tests/upgrade-quiz-bundle-leak-u3.test.ts pins it in
// sync with the real certReadinessList() — a bank/blueprint change
// that alters any count fails the suite until this list is
// regenerated (bun /home/z/my-project/scripts/gen-cert-list.ts).
// ============================================================

/** Static mirror of certReadinessList() — see header. */
export const CERT_READINESS_LIST: Array<{ slug: string; name: string; count: number; level: string }> = [
  { slug: "network-plus", name: "CompTIA Network+ (N10-009)", count: 43, level: "L1" },
  { slug: "cwna", name: "CWNP CWNA (CWNA-109)", count: 43, level: "L1" },
  { slug: "wireshark-wna", name: "Wireshark Network Analyst (WCNA)", count: 44, level: "L2" },
  { slug: "ccst-networking", name: "Cisco CCST Networking (100-150)", count: 39, level: "L1" },
  { slug: "ccna", name: "Cisco CCNA (200-301)", count: 41, level: "L1" },
  { slug: "ccna-automation", name: "Cisco DevNet Associate / CCNA Automation (200-901)", count: 38, level: "L2" },
  { slug: "ccnp-encor", name: "Cisco CCNP Enterprise (350-401 ENCOR)", count: 52, level: "L2" },
  { slug: "ccie-ei", name: "CCIE Enterprise Infrastructure (lab)", count: 54, level: "L3" },
  { slug: "jncia-junos", name: "Juniper JNCIA-Junos (JN0-105)", count: 33, level: "L1" },
  { slug: "arista-ace-a", name: "Arista ACE-A / ACE-P / ACE-E", count: 30, level: "L2" },
  { slug: "aruba-aca", name: "HPE Aruba ACA / ACP tracks", count: 34, level: "L1" },
  { slug: "aws-ans-c01", name: "AWS Advanced Networking Specialty (ANS-C01)", count: 60, level: "L2" },
  { slug: "az-700", name: "Microsoft Azure Network Engineer (AZ-700)", count: 59, level: "L2" },
  { slug: "gcp-network-eng", name: "Google Cloud Network Engineer (PNC)", count: 54, level: "L2" },
  { slug: "vmware-vcp-nv", name: "VMware VCP-NV (NSX)", count: 52, level: "L2" },
  { slug: "isc2-cc", name: "ISC2 Certified in Cybersecurity (CC)", count: 52, level: "L1" },
  { slug: "google-cybersec-cert", name: "Google Cybersecurity Certificate", count: 53, level: "L1" },
  { slug: "security-plus", name: "CompTIA Security+ (SY0-801)", count: 54, level: "L1" },
  { slug: "ccst-cybersecurity", name: "Cisco CCST Cybersecurity (100-160)", count: 55, level: "L1" },
  { slug: "cysa-plus", name: "CompTIA CySA+ (CS0-004)", count: 52, level: "L2" },
  { slug: "ccna-cyberops", name: "Cisco CyberOps Associate (200-201 CBROPS)", count: 55, level: "L2" },
  { slug: "ecc-csa", name: "EC-Council Certified SOC Analyst (CSA)", count: 59, level: "L2" },
  { slug: "ecc-cnd", name: "EC-Council Certified Network Defender (CND)", count: 66, level: "L2" },
  { slug: "sc-200", name: "Microsoft SC-200 Security Operations Analyst", count: 54, level: "L2" },
  { slug: "btl1", name: "Centri Blue Team Level 1 (BTL1)", count: 64, level: "L2" },
  { slug: "btl2", name: "Centri Blue Team Level 2 (BTL2)", count: 60, level: "L3" },
  { slug: "thm-sal1", name: "TryHackMe SAL1 / SAL2", count: 53, level: "L2" },
  { slug: "htb-cdsa", name: "HTB Certified Defensive Security Analyst (CDSA)", count: 60, level: "L2" },
  { slug: "cyberdefenders-ccd", name: "CyberDefenders Certified CyberDefender (CCD)", count: 64, level: "L3" },
  { slug: "offsec-osda", name: "OffSec OSDA / OSIR", count: 61, level: "L3" },
  { slug: "ccnp-cybersecurity", name: "Cisco CCNP Cybersecurity (350-201 CBRCOR + 300-215/220)", count: 48, level: "L3" },
  { slug: "securityx", name: "CompTIA SecurityX (CAS-005)", count: 53, level: "L3" },
  { slug: "gsec", name: "SANS GIAC Security Essentials (GSEC)", count: 65, level: "L2" },
  { slug: "gcia", name: "GIAC Certified Intrusion Analyst (GCIA)", count: 45, level: "L3" },
  { slug: "gcih", name: "GIAC Certified Incident Handler (GCIH)", count: 58, level: "L2" },
  { slug: "gmon", name: "GIAC Continuous Monitoring & Network Forensics (GMON)", count: 38, level: "L3" },
  { slug: "gsoc", name: "GIAC Security Operations Center (GSOC)", count: 56, level: "L2" },
  { slug: "gced", name: "GIAC Certified Enterprise Defender (GCED)", count: 56, level: "L3" },
  { slug: "gse", name: "GIAC Security Expert (GSE)", count: 58, level: "L3" },
]
