import { useState } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AccountCircle from '@mui/icons-material/AccountCircle';
import SettingsIcon from '@mui/icons-material/Settings';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useInatDownloadStatus } from '../../hooks/useInatDownloadStatus';
import { YourAccountDialog } from '../accounts/YourAccountDialog';
import type { UserAccount } from '../../types';

type HeaderProps = {
  readonly account: UserAccount;
  readonly onAccountUpdated: (account: UserAccount) => void;
  readonly onLogout: () => void;
};

export const Header = ({ account, onAccountUpdated, onLogout }: HeaderProps) => {
  const [settingsMenuAnchor, setSettingsMenuAnchor] = useState<null | HTMLElement>(null);
  const [managementMenuAnchor, setManagementMenuAnchor] = useState<null | HTMLElement>(null);
  const [accountMenuAnchor, setAccountMenuAnchor] = useState<null | HTMLElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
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
          <IconButton
            size="large"
            color="inherit"
            title={account.email}
            aria-label="Account"
            aria-haspopup="menu"
            aria-expanded={Boolean(accountMenuAnchor)}
            aria-controls={accountMenuAnchor ? 'account-menu' : undefined}
            onClick={(event) => setAccountMenuAnchor(event.currentTarget)}
          >
            <AccountCircle />
          </IconButton>
          <Menu id="account-menu" anchorEl={accountMenuAnchor} open={Boolean(accountMenuAnchor)} onClose={() => setAccountMenuAnchor(null)}>
            <MenuItem onClick={() => { setAccountMenuAnchor(null); setAccountOpen(true); }}>Your account</MenuItem>
            <MenuItem onClick={() => { setAccountMenuAnchor(null); onLogout(); }}>Logout</MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>
      {accountOpen && <YourAccountDialog account={account} onAccountUpdated={onAccountUpdated} onClose={() => setAccountOpen(false)} />}
    </>
  );
};
