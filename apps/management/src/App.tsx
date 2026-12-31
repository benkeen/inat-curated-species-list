import { Route, Routes, BrowserRouter, Navigate, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { Header } from './components/header/Header';
import Container from '@mui/material/Container';
import * as mainActions from './store/main/main.actions';
import * as mainSelectors from './store/main/main.selectors';
import * as C from './constants';
import { createTheme, ThemeProvider } from '@mui/material';
import { BaselineSpecies } from './components/baseline/BaselineSpecies';
import { FileSettings } from './components/settings/FileSettings';
import { MainSettingsPage } from './components/settings/MainSettings';
import { PublishSettings } from './components/settings/PublishSettings';
import { UpdateChecklist } from './components/checklist/UpdateChecklist';
import { ChecklistView } from './components/checklist/ChecklistView';
import { UnconfirmedSpecies } from './components/checklist-candidates/UnconfirmedSpecies';
import { CuratedSpecies } from './components/curated-species/CuratedSpecies';
import { AccountsPage } from './components/accounts/AccountsPage';
import { LoginPage } from './components/accounts/LoginPage';
import { Spinner } from './components/loading/spinner';
import { getApiUrl } from './api/api';
import type { UserAccount } from './types';
import store, { persistor } from './store';

const checkState = async (store: any) => {
  const lastAppStateVersion = mainSelectors.getAppStateVersion(store.getState());
  if (lastAppStateVersion !== C.APP_STATE_VERSION) {
    await store.dispatch(mainActions.purgeState());
  }
};

const LegacyChecklistRedirect = () => {
  const { hash, search } = useLocation();
  return <Navigate to={{ pathname: '/', search, hash }} replace />;
};

const LegacyCandidatesRedirect = () => {
  const { hash, search } = useLocation();
  return <Navigate to={{ pathname: '/checklist-candidates', search, hash }} replace />;
};

const LegacyUpdateInatDataRedirect = () => {
  const { hash, search } = useLocation();
  return <Navigate to={{ pathname: '/management/checklist', search, hash }} replace />;
};

function App() {
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [meResponse, statusResponse] = await Promise.all([
          fetch(getApiUrl('auth/me')),
          fetch(getApiUrl('auth/status')),
        ]);
        if (!meResponse.ok || !statusResponse.ok) throw new Error('Unable to connect to the management server.');
        const [{ account: currentAccount }, status] = await Promise.all([meResponse.json(), statusResponse.json()]);
        setAccount(currentAccount);
        setSetupRequired(status.setupRequired);
      } catch (e) {
        setAuthError((e as Error).message);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  const logout = async () => {
    try {
      const response = await fetch(getApiUrl('auth/logout'), { method: 'POST' });
      if (!response.ok) throw new Error('Unable to log out. Please try again.');
      setAccount(null);
    } catch (e) {
      setAuthError((e as Error).message);
    }
  };

  const theme = createTheme({
    typography: {
      fontFamily: 'Trebuchet MS',
    },
    palette: {
      primary: {
        main: '#1d64a8',
      },
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
      },
      MuiButtonBase: {
        defaultProps: {
          disableRipple: true,
        },
      },
    },
  });

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor} onBeforeLift={() => checkState(store)}>
        <ThemeProvider theme={theme}>
          <BrowserRouter>
            {!authLoading && !authError && account && <Header account={account} onAccountUpdated={setAccount} onLogout={logout} />}
            <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
              {authLoading ? (
                <Spinner />
              ) : authError ? (
                <Alert severity="error">{authError}</Alert>
              ) : !account ? (
                <LoginPage setupRequired={setupRequired} onLogin={setAccount} />
              ) : (
                <Routes>
                  <Route path="/" element={<ChecklistView />} />
                  <Route path="baseline-species" element={<BaselineSpecies />} />
                  <Route path="update-inat-data" element={<LegacyUpdateInatDataRedirect />} />
                  <Route path="curated-species" element={<CuratedSpecies />} />
                  <Route path="checklist-candidates" element={<UnconfirmedSpecies />} />
                  <Route path="unconfirmed-species" element={<LegacyCandidatesRedirect />} />
                  <Route path="settings/main" element={<MainSettingsPage />} />
                  <Route path="settings/files" element={<FileSettings />} />
                  <Route path="settings/publish" element={<PublishSettings />} />
                  <Route
                    path="accounts"
                    element={account.role === 'admin' ? (
                      <AccountsPage currentAccount={account} onAccountUpdated={(updated) => {
                        if (updated.id === account.id) {
                          setAccount(updated.active && updated.role === account.role ? updated : null);
                        }
                      }} />
                    ) : <Navigate to="/" replace />}
                  />
                  <Route path="management/checklist" element={<UpdateChecklist />} />
                  <Route path="curated-checklist" element={<LegacyChecklistRedirect />} />
                </Routes>
              )}
            </Container>
          </BrowserRouter>
        </ThemeProvider>
      </PersistGate>
    </Provider>
  );
}

// <Link component={RouterLink} to="/home">home </Link>

export default App;
