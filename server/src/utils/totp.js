import { verify } from 'otplib';

export async function verifyTotpCode(secret, code) {
  if (typeof secret !== 'string' || !secret || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return false;
  }
  const result = await verify({ secret, token: code });
  return result.valid;
}
