import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { UniversityDomain } from '../models/UniversityDomain.js';

const STANDARD_EDU_REGEX =
  /(\.edu(\.[a-z]{2})?|\.ac\.[a-z]{2,3}|university\.[a-z]{2,3})$/i;

export async function isApprovedUniversityEmail(email: string): Promise<{
  allowed: boolean;
  domain: string;
  matchedUniversity?: string;
}> {
  const parts = email.toLowerCase().trim().split('@');
  if (parts.length !== 2) return { allowed: false, domain: '' };
  const domain = parts[1];

  const whitelisted = await UniversityDomain.findOne({ domain, isActive: true }).lean();
  if (whitelisted) {
    return {
      allowed: true,
      domain,
      matchedUniversity: whitelisted.universityName,
    };
  }

  if (env.allowStandardEduDomains && STANDARD_EDU_REGEX.test(domain)) {
    return { allowed: true, domain };
  }

  return { allowed: false, domain };
}

export function generateVerificationToken(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

export function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function sendVerificationEmail(params: {
  to: string;
  name: string;
  rawToken: string;
}): Promise<{ verificationUrl: string; sentViaSmtp: boolean }> {
  const verificationUrl = `${env.frontendUrl}/verify-email?token=${encodeURIComponent(
    params.rawToken
  )}`;

  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: { user: env.smtpUser, pass: env.smtpPass },
    });

    await transporter.sendMail({
      from: env.smtpFrom,
      to: params.to,
      subject: 'Verify your CampusConnect university email',
      html: `
        <div style="font-family:Inter,system-ui,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
          <h2 style="color:#1e1b4b;margin-bottom:8px;">Welcome to CampusConnect, ${params.name}!</h2>
          <p style="color:#475569;line-height:1.6;">Verify your university email address to unlock lost &amp; found claims, academic help uploads, and community messaging.</p>
          <a href="${verificationUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#4338ca;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">Verify University Email</a>
          <p style="color:#64748b;font-size:12px;">This link expires in 24 hours. If you did not register, you can safely ignore this email.</p>
        </div>
      `,
    });

    return { verificationUrl, sentViaSmtp: true };
  }

  console.log(`[EmailVerification] Dev link for ${params.to}: ${verificationUrl}`);
  return { verificationUrl, sentViaSmtp: false };
}
