// ─────────────────────────────────────────────────────────────────────────────
// Data Normalization Utilities
// Step 1 of the classification pipeline: normalize before matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalize email — lowercase + trim
 * Production: also handle common typos (gmail.ocm → gmail.com) if needed
 */
export function normalizeEmail(email: string): string {
  return email.toLowerCase().trim()
}

/**
 * Normalize phone — strip all non-digits
 * Semi-clean: removes spaces, dashes, parens, country code formatting
 */
export function normalizePhone(phone: string): string {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  // Strip leading country code (1 for US)
  return digits.startsWith('1') && digits.length === 11 ? digits.slice(1) : digits
}

/**
 * Extract domain from email address
 */
export function domainFromEmail(email: string): string {
  const normalized = normalizeEmail(email)
  const parts = normalized.split('@')
  return parts.length === 2 ? parts[1] : ''
}

/**
 * Extract domain from URL or company website
 */
export function domainFromUrl(url: string): string {
  if (!url) return ''
  try {
    const withProtocol = url.startsWith('http') ? url : `https://${url}`
    const parsed = new URL(withProtocol)
    return parsed.hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return url.toLowerCase().trim()
  }
}

/**
 * Normalize LinkedIn URL to a consistent format
 */
export function normalizeLinkedIn(url: string): string {
  if (!url) return ''
  try {
    const withProtocol = url.startsWith('http') ? url : `https://${url}`
    const parsed = new URL(withProtocol)
    // Keep only the path (profiles vary in trailing slashes)
    return parsed.pathname.replace(/\/$/, '').toLowerCase()
  } catch {
    return url.toLowerCase().trim()
  }
}

/**
 * Normalize company name — lowercase, trim, remove common suffixes
 * Semi-clean matching as specified
 */
export function normalizeCompany(name: string): string {
  if (!name) return ''
  return name
    .toLowerCase()
    .trim()
    .replace(/\b(inc|llc|ltd|corp|co|company|group|holdings|international|intl)\.?\b/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface NormalizedRow {
  normalizedEmail:  string
  normalizedPhone:  string
  normalizedDomain: string
  normalizedLinkedIn: string
}

export function normalizeRow(row: {
  email:       string
  phone?:      string | null
  linkedinUrl?: string | null
}): NormalizedRow {
  return {
    normalizedEmail:   normalizeEmail(row.email || ''),
    normalizedPhone:   normalizePhone(row.phone || ''),
    normalizedDomain:  domainFromEmail(row.email || ''),
    normalizedLinkedIn: normalizeLinkedIn(row.linkedinUrl || ''),
  }
}
