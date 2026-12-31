import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { Request, Response } from 'express';

test('email accounts and legacy username migration', async (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'management-accounts-'));
  const file = path.join(folder, 'accounts.json');
  const previousFile = process.env.ACCOUNTS_FILE;
  process.env.ACCOUNTS_FILE = file;
  t.after(() => {
    if (previousFile === undefined) delete process.env.ACCOUNTS_FILE;
    else process.env.ACCOUNTS_FILE = previousFile;
    fs.rmSync(file, { force: true });
    fs.rmdirSync(folder);
  });

  const { createFirstAdmin, createAccount, updateAccount, updateOwnAccount, listAccounts, login, validateEmail } =
    await import('./accounts.js');
  const signIn = (email: string, password: string) => login(
    { body: { email, password }, ip: '127.0.0.1' } as Request,
    { setHeader: () => undefined } as Response,
  );
  const readStoredAccounts = () => JSON.parse(fs.readFileSync(file, 'utf8')) as Array<Record<string, string>>;

  for (const invalid of ['', 'admin', 'x@.com', 'x@example..com', 'a..b@example.com']) {
    assert.equal(validateEmail(invalid), false, invalid);
  }
  assert.equal(validateEmail(' Admin+test@Example.com '), true);

  await assert.rejects(createFirstAdmin(' ', 'Admin', 'admin@example.com', 'password1'), /first name and last name/);
  await assert.rejects(createFirstAdmin('First', '', 'admin@example.com', 'password1'), /first name and last name/);
  await createFirstAdmin(' First ', ' Admin ', ' Admin@Example.com ', 'password1');
  const [admin] = readStoredAccounts();
  assert.equal(admin.firstName, 'First');
  assert.equal(admin.lastName, 'Admin');
  assert.equal(admin.email, 'Admin@Example.com');
  assert.ok(admin.passwordHash.startsWith('$argon2id$'));
  assert.equal(JSON.stringify(admin).includes('password1'), false);
  assert.equal((await signIn('admin@example.COM', 'password1')).status, 200);
  assert.equal((await signIn('admin@example.com', 'incorrect')).status, 401);
  const validUser = { firstName: ' First ', lastName: ' Person ', email: 'person@example.com', password: 'password2', role: 'user' };
  for (const names of [{ firstName: '' }, { lastName: '   ' }, { firstName: undefined }, { lastName: null }]) {
    assert.equal((await createAccount({ ...validUser, ...names })).status, 400);
  }
  assert.equal((await createAccount({ ...validUser, email: 'not-an-email' })).status, 400);
  assert.equal((await createAccount({ ...validUser, email: 'ADMIN@example.com' })).status, 409);

  const legacyAdmin = { ...admin };
  delete legacyAdmin.email;
  delete legacyAdmin.firstName;
  delete legacyAdmin.lastName;
  fs.writeFileSync(file, JSON.stringify([{ ...legacyAdmin, username: 'admin' }]));
  assert.equal((await signIn('ADMIN', 'password1')).status, 200);
  const created = await createAccount(validUser);
  assert.equal(created.status, 201);
  assert.equal(created.account?.firstName, 'First');
  assert.equal(created.account?.lastName, 'Person');
  assert.equal(readStoredAccounts()[1].firstName, 'First');
  assert.equal(readStoredAccounts()[1].lastName, 'Person');
  assert.equal(readStoredAccounts()[0].username, 'admin');
  assert.equal(readStoredAccounts()[0].email, undefined);
  assert.equal((await signIn('person@EXAMPLE.com', 'password2')).status, 200);
  assert.equal(updateAccount(admin.id, { email: 'PERSON@example.com', role: 'admin', active: true }).status, 409);
  assert.equal(updateAccount(admin.id, { email: 'invalid', role: 'admin', active: true }).status, 400);
  assert.equal(updateAccount(admin.id, { email: 'new@example.com', role: 'admin', active: true, firstName: ' ' }).status, 400);
  const migrated = updateAccount(admin.id, { email: 'new@example.com', role: 'admin', active: true });
  assert.equal(migrated.status, 200);
  assert.equal(readStoredAccounts()[0].username, undefined);
  assert.equal(readStoredAccounts()[0].email, 'new@example.com');
  assert.equal((await signIn('admin', 'password1')).status, 401);
  assert.equal((await signIn('new@example.com', 'password1')).status, 200);
  assert.deepEqual(listAccounts().map((account) => account.email), ['new@example.com', 'person@example.com']);
  const updated = updateAccount(admin.id, { email: 'new@example.com', role: 'admin', active: true, firstName: ' New ', lastName: ' Admin ' });
  assert.equal(updated.account?.firstName, 'New');
  assert.equal(updated.account?.lastName, 'Admin');
  assert.equal(readStoredAccounts()[0].firstName, 'New');
  assert.equal(readStoredAccounts()[0].lastName, 'Admin');
  assert.equal((await signIn('new@example.com', 'password1')).body.account?.firstName, 'New');
  const userId = created.account!.id;
  assert.equal(updateOwnAccount('missing', validUser).status, 401);
  assert.equal(updateOwnAccount(userId, { ...validUser, firstName: '  ' }).status, 400);
  assert.equal(updateOwnAccount(userId, { ...validUser, email: 'NEW@example.com' }).status, 409);
  const ownUpdate = updateOwnAccount(userId, {
    firstName: ' Updated ',
    lastName: ' User ',
    email: ' updated@example.com ',
    role: 'admin',
    active: false,
    id: admin.id,
  });
  assert.equal(ownUpdate.status, 200);
  assert.equal(ownUpdate.account?.firstName, 'Updated');
  assert.equal(ownUpdate.account?.lastName, 'User');
  assert.equal(ownUpdate.account?.email, 'updated@example.com');
  assert.equal(ownUpdate.account?.role, 'user');
  assert.equal(ownUpdate.account?.active, true);
  assert.equal(readStoredAccounts()[0].email, 'new@example.com');
  assert.equal(readStoredAccounts()[1].email, 'updated@example.com');
  assert.equal(updateAccount(userId, { email: 'updated@example.com', role: 'user', active: false }).status, 200);
  assert.equal(updateOwnAccount(userId, validUser).status, 401);
});
