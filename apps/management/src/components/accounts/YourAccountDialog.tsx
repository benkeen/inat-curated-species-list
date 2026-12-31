import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { getApiUrl } from '../../api/api';
import type { UserAccount } from '../../types';

type YourAccountDialogProps = {
  readonly account: UserAccount;
  readonly onAccountUpdated: (account: UserAccount) => void;
  readonly onClose: () => void;
};

export const YourAccountDialog = ({ account, onAccountUpdated, onClose }: YourAccountDialogProps) => {
  const [firstName, setFirstName] = useState(account.firstName ?? '');
  const [lastName, setLastName] = useState(account.lastName ?? '');
  const [email, setEmail] = useState(account.email);
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError('');
    setProfileSaved(false);
    setProfileLoading(true);
    try {
      const response = await fetch(getApiUrl('auth/me'), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to update your account.');
      const updated = result.account as UserAccount;
      setFirstName(updated.firstName ?? '');
      setLastName(updated.lastName ?? '');
      setEmail(updated.email);
      onAccountUpdated(updated);
      setProfileSaved(true);
    } catch (error) {
      setProfileError((error as Error).message);
    } finally {
      setProfileLoading(false);
    }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSaved(false);
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setPasswordLoading(true);
    try {
      const response = await fetch(getApiUrl('auth/password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to change password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
    } catch (error) {
      setPasswordError((error as Error).message);
    } finally {
      setPasswordLoading(false);
    }
  };

  const loading = profileLoading || passwordLoading;

  return (
    <Dialog open onClose={loading ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="your-account-title">
      <DialogTitle id="your-account-title">Your account</DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={saveProfile}>
          {profileError && <Alert severity="error" sx={{ mt: 1 }}>{profileError}</Alert>}
          {profileSaved && <Alert severity="success" sx={{ mt: 1 }}>Your account has been updated.</Alert>}
          <TextField required autoFocus fullWidth margin="dense" label="First name" autoComplete="given-name" value={firstName} onChange={(event) => { setFirstName(event.target.value); setProfileSaved(false); }} />
          <TextField required fullWidth margin="dense" label="Last name" autoComplete="family-name" value={lastName} onChange={(event) => { setLastName(event.target.value); setProfileSaved(false); }} />
          <TextField required fullWidth margin="dense" label="Email" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setProfileSaved(false); }} />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Role: {account.role === 'admin' ? 'Admin' : 'User'} &middot; Status: {account.active ? 'Active' : 'Disabled'}
          </Typography>
          <Button type="submit" variant="contained" disabled={loading} sx={{ mt: 2 }}>Save account</Button>
        </Box>
        <Divider sx={{ my: 2 }} />
        <Box component="form" onSubmit={changePassword}>
          <Typography variant="subtitle1">Change password</Typography>
          {passwordError && <Alert severity="error" sx={{ mt: 1 }}>{passwordError}</Alert>}
          {passwordSaved && <Alert severity="success" sx={{ mt: 1 }}>Your password has been changed.</Alert>}
          <TextField required fullWidth margin="dense" label="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => { setCurrentPassword(event.target.value); setPasswordSaved(false); }} />
          <TextField required fullWidth margin="dense" label="New password" type="password" autoComplete="new-password" helperText="At least 8 characters; maximum 1024 UTF-8 bytes" value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setPasswordSaved(false); }} />
          <TextField required fullWidth margin="dense" label="Confirm new password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setPasswordSaved(false); }} />
          <Button type="submit" disabled={loading} sx={{ mt: 1 }}>Change password</Button>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};
