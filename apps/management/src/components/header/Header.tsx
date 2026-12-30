import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AccountCircle from '@mui/icons-material/AccountCircle';
import Logout from '@mui/icons-material/Logout';
import SettingsIcon from '@mui/icons-material/Settings';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import LockResetIcon from '@mui/icons-material/LockReset';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useInatDownloadStatus } from '../../hooks/useInatDownloadStatus';
import { getApiUrl } from '../../api/api';
import type { UserAccount } from '../../types';

type HeaderProps = {
  readonly account: UserAccount;
  readonly onLogout: () => void;
};

export const Header = ({ account, onLogout }: HeaderProps) => {
  const [settingsMenuAnchor, setSettingsMenuAnchor] = useState<null | HTMLElement>(null);
  const [managementMenuAnchor, setManagementMenuAnchor] = useState<null | HTMLElement>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const location = useLocation();
  const checklistSelected = location.pathname === '/' || location.pathname === '/curated-checklist';
  const managementItems = [
    { label: 'Update iNat data', path: '/update-inat-data' },
    { label: 'Curated Species', path: '/curated-species' },
    { label: 'Baseline species', path: '/baseline-species' },
    { label: 'Checklist candidates', path: '/checklist-candidates' },
    { label: 'Generate checklist', path: '/management/checklist' },
  ];
  const managementSelected = managementItems.some((item) => item.path === location.pathname);
  const { status: downloadStatus, startedAt, progress } = useInatDownloadStatus();

  const downloadTooltip = (() => {
    if (downloadStatus !== 'running') return '';
    if (!progress || !startedAt || progress.packetNum <= 1) return 'Active iNat observation download';
    const elapsed = Date.now() - new Date(startedAt).getTime();
    const msPerPacket = elapsed / progress.packetNum;
    const remainingMs = (progress.totalPackets - progress.packetNum) * msPerPacket;
    const mins = Math.floor(remainingMs / 60_000);
    const secs = Math.round((remainingMs % 60_000) / 1000);
    const etaStr = mins > 0 ? `~${mins}m ${secs}s remaining` : `~${secs}s remaining`;
    return `Active iNat observation download — ${etaStr}`;
  })();

  const submitPasswordChange = async (event: FormEvent<HTMLFormElement>) => {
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
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Unable to change password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSaved(true);
    } catch (e) {
      setPasswordError((e as Error).message);
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <>
      <AppBar position="sticky" elevation={0}>
        <Toolbar sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6" sx={{ my: 2, mr: 2 }}>
            Curated Checklist Manager
          </Typography>
          <Box component="nav" aria-label="Main navigation" sx={{ display: 'flex', gap: 1 }}>
            <Button
              component={RouterLink}
              to="/"
              color="inherit"
              aria-current={checklistSelected ? 'page' : undefined}
              sx={{
                bgcolor: checklistSelected ? 'rgba(255,255,255,0.2)' : 'transparent',
                '&:link, &:visited': { color: 'inherit' },
              }}
            >
              Checklist
            </Button>
            <Button
              color="inherit"
              endIcon={<ArrowDropDownIcon />}
              aria-haspopup="menu"
              aria-expanded={Boolean(managementMenuAnchor)}
              aria-controls={managementMenuAnchor ? 'management-menu' : undefined}
              onClick={(event) => setManagementMenuAnchor(event.currentTarget)}
              sx={{ bgcolor: managementSelected ? 'rgba(255,255,255,0.2)' : 'transparent' }}
            >
              Management
            </Button>
          </Box>
          <Menu
            id="management-menu"
            anchorEl={managementMenuAnchor}
            open={Boolean(managementMenuAnchor)}
            onClose={() => setManagementMenuAnchor(null)}
          >
            {managementItems.map(({ label, path }) => (
              <MenuItem
                key={path}
                component={RouterLink}
                to={path}
                selected={location.pathname === path}
                onClick={() => setManagementMenuAnchor(null)}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>
          <Box sx={{ flexGrow: 1 }} />
          {downloadStatus === 'running' && (
            <Tooltip title={downloadTooltip}>
              <CircularProgress size={20} color="inherit" sx={{ mr: 1 }} />
            </Tooltip>
          )}
          <IconButton
            size="large"
            aria-label="settings"
            color="inherit"
            onClick={(e) => setSettingsMenuAnchor(e.currentTarget)}
          >
            <SettingsIcon />
          </IconButton>
          <Menu
            anchorEl={settingsMenuAnchor}
            open={Boolean(settingsMenuAnchor)}
            onClose={() => setSettingsMenuAnchor(null)}
          >
            <MenuItem
              component={RouterLink}
              to="/settings/main"
              onClick={() => setSettingsMenuAnchor(null)}
            >
              Project settings
            </MenuItem>
            <MenuItem
              component={RouterLink}
              to="/settings/files"
              onClick={() => setSettingsMenuAnchor(null)}
            >
              Files/Backup
            </MenuItem>
            <MenuItem
              component={RouterLink}
              to="/settings/publish"
              onClick={() => setSettingsMenuAnchor(null)}
            >
              Publish Settings
            </MenuItem>
            {account.role === 'admin' && (
              <>
                <Divider />
                <MenuItem
                  component={RouterLink}
                  to="/accounts"
                  onClick={() => setSettingsMenuAnchor(null)}
                >
                  Accounts
                </MenuItem>
              </>
            )}
          </Menu>
          <IconButton size="large" color="inherit" title={account.email}>
            <AccountCircle />
          </IconButton>
          <IconButton size="large" aria-label="Change password" color="inherit" onClick={() => setPasswordOpen(true)}>
            <LockResetIcon />
          </IconButton>
          <IconButton size="large" aria-label="Log out" color="inherit" onClick={onLogout}>
            <Logout />
          </IconButton>
        </Toolbar>
      </AppBar>
      <Dialog open={passwordOpen} onClose={() => setPasswordOpen(false)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={submitPasswordChange}>
          <DialogTitle>Change password</DialogTitle>
          <DialogContent>
            {passwordError && <Alert severity="error" sx={{ mt: 1 }}>{passwordError}</Alert>}
            {passwordSaved && <Alert severity="success" sx={{ mt: 1 }}>Your password has been changed.</Alert>}
            <TextField
              required
              fullWidth
              margin="dense"
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <TextField
              required
              fullWidth
              margin="dense"
              label="New password"
              type="password"
              autoComplete="new-password"
              helperText="At least 8 characters; maximum 1024 UTF-8 bytes"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <TextField
              required
              fullWidth
              margin="dense"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPasswordOpen(false)}>Close</Button>
            <Button type="submit" disabled={passwordLoading}>Change password</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
};
