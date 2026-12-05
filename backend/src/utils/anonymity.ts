import crypto from 'crypto';
import type { Types } from 'mongoose';

export interface PublicAuthor {
  _id: string | null;
  name: string;
  university: string | null;
  department: string | null;
  degreeProgram: string | null;
  semester: string | null;
  avatarUrl: string | null;
  isAnonymous: boolean;
  isVerified: boolean;
}

export interface RawAuthorDoc {
  _id?: Types.ObjectId | string;
  name?: string;
  university?: string;
  department?: string;
  degreeProgram?: string;
  semester?: string;
  avatarUrl?: string | null;
  isEmailVerified?: boolean;
  privacy?: {
    showSemester?: boolean;
    showDepartment?: boolean;
  };
}

/**
 * Serializes an author object while strictly enforcing Anonymous Mode.
 * When `isAnonymous` is true, no real identifier, name, email, avatar, or
 * academic profile field is ever leaked to external viewers.
 */
export function sanitizeAuthor(
  authorDoc: RawAuthorDoc | Types.ObjectId | string | null | undefined,
  isAnonymous: boolean,
  aliasLabel = 'Anonymous Student'
): PublicAuthor {
  if (isAnonymous || !authorDoc || typeof authorDoc === 'string' || !('name' in authorDoc)) {
    return {
      _id: null,
      name: aliasLabel,
      university: null,
      department: null,
      degreeProgram: null,
      semester: null,
      avatarUrl: null,
      isAnonymous: true,
      isVerified: true,
    };
  }

  return {
    _id: authorDoc._id ? String(authorDoc._id) : null,
    name: authorDoc.name || 'Student',
    university: authorDoc.university || null,
    department: authorDoc.privacy?.showDepartment === false ? null : authorDoc.department || null,
    degreeProgram: authorDoc.degreeProgram || null,
    semester: authorDoc.privacy?.showSemester === false ? null : authorDoc.semester || null,
    avatarUrl: authorDoc.avatarUrl || null,
    isAnonymous: false,
    isVerified: Boolean(authorDoc.isEmailVerified),
  };
}

/**
 * Checks whether the current viewer owns a record without leaking the author's ID when anonymous.
 */
export function isRecordOwner(
  authorField: RawAuthorDoc | Types.ObjectId | string | null | undefined,
  viewerId?: string | null
): boolean {
  if (!authorField || !viewerId) return false;
  const rawId =
    typeof authorField === 'string'
      ? authorField
      : '_id' in authorField && authorField._id
      ? String(authorField._id)
      : String(authorField);
  return rawId === String(viewerId);
}

/**
 * Generates a short opaque alias for anonymous messaging threads (e.g., "Anonymous Student #7F3A")
 * so participants can distinguish roles in a thread without revealing identity.
 */
export function buildAnonymousAlias(seedInput: string, label = 'Anonymous Student'): string {
  const hash = crypto.createHash('sha256').update(seedInput).digest('hex').slice(0, 4).toUpperCase();
  return `${label} #${hash}`;
}

/**
 * Redacts sensitive patterns such as full serial numbers, national IDs, student IDs,
 * phone numbers, and email addresses from public Lost & Found descriptions.
 */
export function redactSensitiveText(input: string): string {
  if (!input) return '';
  return input
    // Mask email addresses in public text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted-email]')
    // Mask long digit sequences (>= 7 digits) or dashed IDs (e.g. 12345-6789012-3)
    .replace(/\b\d{3,6}[-\s]?\d{4,8}(?:[-\s]?\d{1,4})?\b/g, (match) => {
      const digitsOnly = match.replace(/\D/g, '');
      if (digitsOnly.length < 7) return match;
      return `${'*'.repeat(Math.max(4, digitsOnly.length - 3))}${digitsOnly.slice(-3)}`;
    })
    // Mask explicit serial/IMEI labels followed by alphanumeric codes >= 6 chars
    .replace(/\b(serial(?:\s*no\.?|\s*number)?|imei|passport|id\s*no\.?)\s*[:#-]?\s*([A-Z0-9-]{6,})/gi, (_, label, code: string) => {
      return `${label}: ${'*'.repeat(Math.max(4, code.length - 3))}${code.slice(-3)}`;
    });
}
