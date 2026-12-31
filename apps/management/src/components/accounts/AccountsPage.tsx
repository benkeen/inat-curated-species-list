import { FormEvent, useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { getApiUrl } from '../../api/api';
import type { UserAccount } from '../../types';

type AccountsPageProps = {
  readonly currentAccount: UserAccount;
  readonly onAccountUpdated: (account: UserAccount) => void;
};

type AccountChanges = Pick<UserAccount, 'email' | 'role' | 'active' | 'firstName' | 'lastName'>;

export const AccountsPage = ({ currentAccount, onAccountUpdated }: AccountsPageProps) => {
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserAccount['role']>('user');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [editTarget, setEditTarget] = useState<UserAccount | null>(null);
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(getApiUrl('accounts'));
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Unable to load accounts.');
      setAccounts(body.accounts as UserAccount[]);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    setAccounts((current) => current.map((account) => account.id === currentAccount.id ? currentAccount : account));
  }, [currentAccount]);

  const closeCreateDialog = () => {
    setCreateOpen(false);
    setCreateError('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setRole('user');
  };

  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setCreateError('');
    setError('');
    setNotice('');
    try {
      const response = await fetch(getApiUrl('accounts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email, password, role }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Unable to create account.');
      closeCreateDialog();
      setNotice(`Account "${email}" created.`);
      await loadAccounts();
    } catch (e) {
      setCreateError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const updateUser = async (account: UserAccount, changes: AccountChanges) => {
    setError('');
    setNotice('');
    const response = await fetch(getApiUrl(`accounts/${encodeURIComponent(account.id)}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? 'Unable to update account.');
    const updated = body.account as UserAccount;
    setAccounts((current) => current.map((item) => item.id === updated.id ? updated : item));
    setNotice(`Account "${updated.email}" updated.`);
    setEditTarget(null);
    onAccountUpdated(updated);
  };

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!resetTarget) return;
    setResetLoading(true);
    setResetError('');
    setError('');
    setNotice('');
    try {
      const response = await fetch(getApiUrl(`accounts/${encodeURIComponent(resetTarget.id)}/password`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPasswordValue }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Unable to reset password.');
      setNotice(`Password reset for "${resetTarget.email}". They will need to log in again.`);
      setResetTarget(null);
      setResetPasswordValue('');
    } catch (e) {
      setResetError((e as Error).message);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <h2>Accounts</h2>
        <Button variant="contained" onClick={() => setCreateOpen(true)}>
          Create Account
        </Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')} sx={{ mb: 2 }}>{notice}</Alert>}

      <Dialog
        open={createOpen}
        onClose={saving ? undefined : closeCreateDialog}
        maxWidth="xs"
        fullWidth
        aria-labelledby="create-account-title"
      >
        <Box component="form" onSubmit={createUser} autoComplete="off">
          <DialogTitle id="create-account-title">Create Account</DialogTitle>
          <DialogContent>
            {createError && <Alert severity="error" sx={{ mb: 2 }}>{createError}</Alert>}
            <TextField
              required
              fullWidth
              margin="normal"
              label="First name"
              autoComplete="off"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
            />
            <TextField
              required
              fullWidth
              margin="normal"
              label="Last name"
              autoComplete="off"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
            />
            <TextField
              required
              fullWidth
              margin="normal"
              label="Email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <TextField
              required
              fullWidth
              margin="normal"
              label="Initial password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              helperText="At least 8 characters; maximum 1024 UTF-8 bytes"
            />
            <FormControl fullWidth margin="normal">
              <InputLabel id="new-account-role-label">Role</InputLabel>
              <Select
                labelId="new-account-role-label"
                label="Role"
                value={role}
                onChange={(event) => setRole(event.target.value as UserAccount['role'])}
              >
                <MenuItem value="user">User</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeCreateDialog} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>Create Account</Button>
          </DialogActions>
        </Box>
      </Dialog>

      {loading ? (
        <p>Loading accounts…</p>
      ) : (
        <TableContainer>
          <Table
            size="small"
            sx={{
              '& .MuiTableCell-root': { borderBottom: 0, padding: '3px' },
              '& thead .MuiTableCell-root': { fontWeight: 'bold', backgroundColor: 'white' },
              '& tbody tr:hover': { backgroundColor: 'hsl(209, 100%, 92%)' },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell>First name</TableCell>
                <TableCell>Last name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {accounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>{account.firstName || '—'}</TableCell>
                  <TableCell>{account.lastName || '—'}</TableCell>
                  <TableCell>{account.email}</TableCell>
                  <TableCell>{account.role === 'admin' ? 'Admin' : 'User'}</TableCell>
                  <TableCell>{account.active ? 'Active' : 'Disabled'}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => setEditTarget(account)}>Edit</Button>
                    <Button size="small" onClick={() => setResetTarget(account)}>Reset password</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {editTarget && (
        <EditAccountDialog account={editTarget} onSave={updateUser} onClose={() => setEditTarget(null)} />
      )}
      <Dialog open={!!resetTarget} onClose={() => setResetTarget(null)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={resetPassword}>
          <DialogTitle>Reset password</DialogTitle>
          <DialogContent>
            {resetTarget && <p>Set a new password for {resetTarget.email}.</p>}
            {resetError && <Alert severity="error" sx={{ mb: 1 }}>{resetError}</Alert>}
            <TextField
              required
              autoFocus
              fullWidth
              label="New password"
              type="password"
              autoComplete="new-password"
              helperText="At least 8 characters; maximum 1024 UTF-8 bytes. This signs the account out everywhere."
              value={resetPasswordValue}
              onChange={(event) => setResetPasswordValue(event.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setResetTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={resetLoading}>Reset password</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
};

type EditAccountDialogProps = {
  readonly account: UserAccount;
  readonly onSave: (account: UserAccount, changes: AccountChanges) => Promise<void>;
  readonly onClose: () => void;
};

const EditAccountDialog = ({ account, onSave, onClose }: EditAccountDialogProps) => {
  const [firstName, setFirstName] = useState(account.firstName ?? '');
  const [lastName, setLastName] = useState(account.lastName ?? '');
  const [email, setEmail] = useState(account.email);
  const [role, setRole] = useState<UserAccount['role']>(account.role);
  const [active, setActive] = useState(account.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave(account, {
        email,
        role,
        active,
        ...(firstName !== (account.firstName ?? '') ? { firstName } : {}),
        ...(lastName !== (account.lastName ?? '') ? { lastName } : {}),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="edit-account-title">
      <Box component="form" onSubmit={submit} autoComplete="off">
        <DialogTitle id="edit-account-title">Edit Account</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
          <TextField
            fullWidth
            margin="normal"
            label="First name"
            autoComplete="off"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
          <TextField
            fullWidth
            margin="normal"
            label="Last name"
            autoComplete="off"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
          <TextField
            required
            autoFocus
            fullWidth
            margin="normal"
            label="Email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FormControl fullWidth margin="normal">
            <InputLabel id="edit-account-role-label">Role</InputLabel>
            <Select
              labelId="edit-account-role-label"
              label="Role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserAccount['role'])}
            >
              <MenuItem value="user">User</MenuItem>
              <MenuItem value="admin">Admin</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth margin="normal">
            <InputLabel id="edit-account-status-label">Status</InputLabel>
            <Select
              labelId="edit-account-status-label"
              label="Status"
              value={active ? 'active' : 'disabled'}
              onChange={(event) => setActive(event.target.value === 'active')}
            >
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="disabled">Disabled</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving || (
            firstName === (account.firstName ?? '') && lastName === (account.lastName ?? '') &&
            email === account.email && role === account.role && active === account.active
          )}>
            Save
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};
