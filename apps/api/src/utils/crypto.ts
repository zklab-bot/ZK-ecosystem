import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateApiKey(): string {
  return `zk_${crypto.randomBytes(32).toString('hex')}`;
}

export function generateExecutionId(): string {
  return `exec_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}
