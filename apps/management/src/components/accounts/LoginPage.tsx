import { FormEvent, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { UserAccount } from '../../types';
import { getApiUrl } from '../../api/api';

type LoginPageProps = {
  readonly setupRequired: boolean;
  readonly error?: string;
  readonly onLogin: (account: UserAccount) => void;
};

export const LoginPage = ({ setupRequired, error, onLogin }: LoginPageProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setLoginError('');
    try {
      const response = await fetch(getApiUrl('auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Login failed.');
      onLogin(result.account as UserAccount);
    } catch (e) {
      setLoginError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '80vh', px: 2 }}>
      <Paper sx={{ p: 4, width: '100%', maxWidth: 420 }}>
        <Typography variant="h5" component="h1" gutterBottom>
          Curated Checklist Manager
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {loginError && <Alert severity="error" sx={{ mb: 2 }}>{loginError}</Alert>}
        {setupRequired ? (
          <Alert severity="info">
            No accounts have been created. The server administrator must create the first admin account with
            {' '}<code>pnpm --filter management-app create-admin</code>
          </Alert>
        ) : (
          <form onSubmit={submit}>
            <TextField
              autoFocus
              required
              fullWidth
              label="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              margin="normal"
              autoComplete="username"
              helperText="Existing accounts can use their former username until updated to an email."
            />
            <TextField
              required
              fullWidth
              label="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              margin="normal"
              autoComplete="current-password"
            />
            <Button type="submit" variant="contained" disabled={loading} sx={{ mt: 2 }}>
              Log in
            </Button>
          </form>
        )}
      </Paper>
    </Box>
  );
};
