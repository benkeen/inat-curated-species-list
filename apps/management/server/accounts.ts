import argon2 from 'argon2';
import { randomBytes, randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const accountsFile = process.env.ACCOUNTS_FILE ?? path.join(__dirname, 'generated', 'accounts.json');
const sessionCookie = 'icsl_session';
const sessionDurationMs = 8 * 60 * 60 * 1000;
const maxLoginAttempts = 5;
const maxIpLoginAttempts = 10;
const loginWindowMs = 15 * 60 * 1000;
const maxTrackedLoginKeys = 10000;
const maxConcurrentPasswordChecks = 4;

export type AccountRole = 'admin' | 'user';

type Account = {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  passwordHash: string;
  role: AccountRole;
  active: boolean;
  createdAt: string;
};

export type PublicAccount = Omit<Account, 'passwordHash' | 'username'>;

type Session = {
  accountId: string;
  expiresAt: number;
};

type LoginAttempt = {
  count: number;
  resetAt: number;
};

const sessions = new Map<string, Session>();
const loginAttempts = new Map<string, LoginAttempt>();
const ipLoginAttempts = new Map<string, LoginAttempt>();
let passwordChecksInProgress = 0;
let dummyPasswordHash: Promise<string> | undefined;

const readAccounts = (): Account[] => {
  if (!fs.existsSync(accountsFile)) return [];
  const parsed: unknown = JSON.parse(fs.readFileSync(accountsFile, 'utf8'));
  if (!Array.isArray(parsed)) {
    throw new Error('The accounts file must contain a JSON array.');
  }
  return parsed.map((entry: Account & { username?: string }) => {
    if (typeof entry.email === 'string') return entry;
    if (typeof entry.username === 'string') return { ...entry, email: entry.username };
    throw new Error('An account has no email or legacy username.');
  });
};

const writeAccounts = (accounts: Account[]): void => {
  const directory = path.dirname(accountsFile);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temporaryFile = `${accountsFile}.${randomUUID()}.tmp`;
  const storedAccounts = accounts.map((account) => {
    if (account.username === undefined) return account;
    const legacyAccount: Partial<Account> = { ...account };
    delete legacyAccount.email;
    return legacyAccount;
  });
  fs.writeFileSync(temporaryFile, JSON.stringify(storedAccounts, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temporaryFile, accountsFile);
  fs.chmodSync(accountsFile, 0o600);
};

const toPublicAccount = (account: Account): PublicAccount => ({
  id: account.id,
  email: account.email,
  firstName: account.firstName,
  lastName: account.lastName,
  role: account.role,
  active: account.active,
  createdAt: account.createdAt,
});
const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const isRateLimited = (attempts: Map<string, LoginAttempt>, key: string, limit: number, now: number): boolean => {
  const attempt = attempts.get(key);
  return !!attempt && attempt.resetAt > now && attempt.count >= limit;
};

const recordLoginAttempt = (attempts: Map<string, LoginAttempt>, key: string, now: number): void => {
  const attempt = attempts.get(key);
  if (attempt && attempt.resetAt > now) {
    attempt.count += 1;
    return;
  }
  if (attempts.size >= maxTrackedLoginKeys) {
    const oldestKey = attempts.keys().next().value;
    if (oldestKey) attempts.delete(oldestKey);
  }
  attempts.set(key, { count: 1, resetAt: now + loginWindowMs });
};

export const validateEmail = (email: unknown): email is string =>
  typeof email === 'string' &&
  email.trim().length <= 254 &&
  /^(?!\.)(?![^@]*\.\.)[a-z0-9.!#$%&'*+/=?^_`{|}~-]+(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(email.trim());

export const validatePassword = (password: unknown): password is string =>
  typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 1024;

export const validateAccountName = (name: unknown): name is string =>
  typeof name === 'string' && name.trim().length > 0;

const createPasswordHash = (password: string): Promise<string> =>
  argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });

const findAccount = (accountId: string): Account | undefined => readAccounts().find((account) => account.id === accountId);

const setSessionCookie = (res: Response, token: string): void => {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${sessionCookie}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(sessionDurationMs / 1000)}${secure}`,
  );
};

const clearSessionCookie = (res: Response): void => {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${sessionCookie}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);
};

const sessionAccount = (req: Request): Account | undefined => {
  const token = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookie}=`))
    ?.slice(sessionCookie.length + 1);
  if (!token) return undefined;

  const session = sessions.get(token);
  if (!session) return undefined;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return undefined;
  }

  const account = findAccount(session.accountId);
  if (!account?.active) {
    sessions.delete(token);
    return undefined;
  }
  return account;
};

export const requireAuthenticated = (req: Request, res: Response, next: NextFunction): void => {
  for (const [token, session] of sessions) {
    if (session.expiresAt <= Date.now()) sessions.delete(token);
  }
  const account = sessionAccount(req);
  if (!account) {
    res.status(401).json({ error: 'Please log in to continue.' });
    return;
  }
  res.locals.account = account;
  next();
};

export const requireAdmin = (_req: Request, res: Response, next: NextFunction): void => {
  const account = res.locals.account as Account | undefined;
  if (account?.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access is required.' });
    return;
  }
  next();
};

export const getCurrentAccount = (req: Request): PublicAccount | undefined => {
  const account = sessionAccount(req);
  return account ? toPublicAccount(account) : undefined;
};

export const isAccountSetupRequired = (): boolean => readAccounts().length === 0;

export const login = async (
  req: Request,
  res: Response,
): Promise<{ status: number; body: { account?: PublicAccount; error?: string } }> => {
  const email = req.body?.email;
  const password = req.body?.password;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return { status: 400, body: { error: 'Enter your email and password.' } };
  }
  if (!email.trim() || email.trim().length > 254 || Buffer.byteLength(password, 'utf8') > 1024) {
    return { status: 401, body: { error: 'Invalid email or password.' } };
  }

  const attemptKey = `${req.ip ?? 'unknown'}:${normalizeEmail(email)}`;
  const ipKey = req.ip ?? 'unknown';
  const now = Date.now();
  if (
    isRateLimited(loginAttempts, attemptKey, maxLoginAttempts, now) ||
    isRateLimited(ipLoginAttempts, ipKey, maxIpLoginAttempts, now)
  ) {
    return { status: 429, body: { error: 'Too many login attempts. Try again in 15 minutes.' } };
  }
  if (passwordChecksInProgress >= maxConcurrentPasswordChecks) {
    return { status: 429, body: { error: 'Login is busy. Try again shortly.' } };
  }
  recordLoginAttempt(loginAttempts, attemptKey, now);
  recordLoginAttempt(ipLoginAttempts, ipKey, now);

  const account = readAccounts().find((candidate) => normalizeEmail(candidate.email) === normalizeEmail(email));
  passwordChecksInProgress += 1;
  let passwordMatches = false;
  try {
    let hash = account?.passwordHash;
    if (!hash) {
      dummyPasswordHash ??= createPasswordHash('invalid-login-placeholder');
      hash = await dummyPasswordHash;
    }
    passwordMatches = await argon2.verify(hash, password).catch(() => false);
  } finally {
    passwordChecksInProgress -= 1;
  }

  if (!account || !account.active || !passwordMatches) {
    return { status: 401, body: { error: 'Invalid email or password.' } };
  }

  loginAttempts.delete(attemptKey);
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { accountId: account.id, expiresAt: now + sessionDurationMs });
  setSessionCookie(res, token);
  return { status: 200, body: { account: toPublicAccount(account) } };
};

export const logout = (req: Request, res: Response): void => {
  const token = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookie}=`))
    ?.slice(sessionCookie.length + 1);
  if (token) sessions.delete(token);
  clearSessionCookie(res);
  res.json({ success: true });
};

export const changeOwnPassword = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const account = res.locals.account as Account;
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || !validatePassword(newPassword)) {
    res.status(400).json({ error: 'Enter your current password and a new password of at least 8 characters and up to 1024 UTF-8 bytes.' });
    return;
  }
  if (!(await argon2.verify(account.passwordHash, currentPassword))) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const passwordHash = await createPasswordHash(newPassword);
  const accounts = readAccounts();
  const index = accounts.findIndex((candidate) => candidate.id === account.id);
  if (index === -1 || !accounts[index]!.active) {
    res.status(401).json({ error: 'Your account is no longer active.' });
    return;
  }
  accounts[index] = { ...accounts[index]!, passwordHash };
  writeAccounts(accounts);

  for (const [token, session] of sessions) {
    if (session.accountId === account.id) sessions.delete(token);
  }
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, { accountId: account.id, expiresAt: Date.now() + sessionDurationMs });
  setSessionCookie(res, token);
  res.json({ success: true });
};

export const listAccounts = (): PublicAccount[] => readAccounts().map(toPublicAccount);

export const createAccount = async (
  body: unknown,
): Promise<{ status: number; account?: PublicAccount; error?: string }> => {
  const input = body as { firstName?: unknown; lastName?: unknown; email?: unknown; password?: unknown; role?: unknown } | null;
  if (!input || !validateAccountName(input.firstName) || !validateAccountName(input.lastName)) {
    return { status: 400, error: 'Enter a first name and last name.' };
  }
  if (!input || !validateEmail(input.email) || !validatePassword(input.password)) {
    return { status: 400, error: 'Enter a valid email address and a password of at least 8 characters and up to 1024 UTF-8 bytes.' };
  }
  if (input.role !== 'admin' && input.role !== 'user') {
    return { status: 400, error: 'Select an account role.' };
  }
  const email = input.email.trim();
  const passwordHash = await createPasswordHash(input.password);
  const accounts = readAccounts();
  if (accounts.some((account) => normalizeEmail(account.email) === normalizeEmail(email))) {
    return { status: 409, error: 'That email address is already in use.' };
  }
  const account: Account = {
    id: randomUUID(),
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email,
    passwordHash,
    role: input.role,
    active: true,
    createdAt: new Date().toISOString(),
  };
  writeAccounts([...accounts, account]);
  return { status: 201, account: toPublicAccount(account) };
};

const hasAnotherActiveAdmin = (accounts: Account[], accountId: string): boolean =>
  accounts.some((account) => account.id !== accountId && account.active && account.role === 'admin');

export const updateAccount = (
  accountId: string,
  body: unknown,
): { status: number; account?: PublicAccount; error?: string } => {
  const input = body as { firstName?: unknown; lastName?: unknown; email?: unknown; role?: unknown; active?: unknown } | null;
  if (!input || !validateEmail(input.email) || (input.role !== 'admin' && input.role !== 'user') || typeof input.active !== 'boolean') {
    return { status: 400, error: 'Enter a valid email address, role, and active status.' };
  }
  if ((input.firstName !== undefined && !validateAccountName(input.firstName)) ||
      (input.lastName !== undefined && !validateAccountName(input.lastName))) {
    return { status: 400, error: 'First and last names cannot be empty.' };
  }
  const accounts = readAccounts();
  const index = accounts.findIndex((account) => account.id === accountId);
  if (index === -1) return { status: 404, error: 'Account not found.' };
  const email = input.email.trim();
  if (accounts.some((account) => account.id !== accountId && normalizeEmail(account.email) === normalizeEmail(email))) {
    return { status: 409, error: 'That email address is already in use.' };
  }

  const existing = accounts[index]!;
  const updated: Account = {
    ...existing,
    ...(typeof input.firstName === 'string' ? { firstName: input.firstName.trim() } : {}),
    ...(typeof input.lastName === 'string' ? { lastName: input.lastName.trim() } : {}),
    email,
    role: input.role,
    active: input.active,
  };
  delete updated.username;
  if (existing.role === 'admin' && existing.active && (updated.role !== 'admin' || !updated.active) && !hasAnotherActiveAdmin(accounts, accountId)) {
    return { status: 400, error: 'The last active administrator cannot be disabled or changed to a user.' };
  }

  accounts[index] = updated;
  writeAccounts(accounts);
  if (!updated.active || updated.role !== existing.role) {
    for (const [token, session] of sessions) {
      if (session.accountId === accountId) sessions.delete(token);
    }
  }
  return { status: 200, account: toPublicAccount(updated) };
};

export const updateOwnAccount = (
  accountId: string,
  body: unknown,
): { status: number; account?: PublicAccount; error?: string } => {
  const account = findAccount(accountId);
  if (!account?.active) return { status: 401, error: 'Your account is no longer active.' };
  const input = body as { firstName?: unknown; lastName?: unknown; email?: unknown } | null;
  if (!input || !validateAccountName(input.firstName) || !validateAccountName(input.lastName)) {
    return { status: 400, error: 'Enter a first name and last name.' };
  }
  return updateAccount(accountId, {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    role: account.role,
    active: account.active,
  });
};

export const setAccountPassword = async (
  accountId: string,
  body: unknown,
): Promise<{ status: number; error?: string }> => {
  const input = body as { password?: unknown } | null;
  if (!input || !validatePassword(input.password)) {
    return { status: 400, error: 'Enter a password of at least 8 characters and up to 1024 UTF-8 bytes.' };
  }
  const passwordHash = await createPasswordHash(input.password as string);
  const accounts = readAccounts();
  const index = accounts.findIndex((account) => account.id === accountId);
  if (index === -1) return { status: 404, error: 'Account not found.' };
  accounts[index] = { ...accounts[index]!, passwordHash };
  writeAccounts(accounts);
  for (const [token, session] of sessions) {
    if (session.accountId === accountId) sessions.delete(token);
  }
  return { status: 200 };
};

export const createFirstAdmin = async (firstName: string, lastName: string, email: string, password: string): Promise<void> => {
  if (readAccounts().length > 0) throw new Error('An account file already exists. Use the Accounts page to manage accounts.');
  if (!validateAccountName(firstName) || !validateAccountName(lastName)) {
    throw new Error('Enter a first name and last name.');
  }
  if (!validateEmail(email) || !validatePassword(password)) {
    throw new Error('Use a valid email address and a password of at least 8 characters and up to 1024 UTF-8 bytes.');
  }
  const passwordHash = await createPasswordHash(password);
  if (readAccounts().length > 0) throw new Error('An account file already exists. Use the Accounts page to manage accounts.');
  const account: Account = {
    id: randomUUID(),
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email: email.trim(),
    passwordHash,
    role: 'admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  writeAccounts([account]);
};
