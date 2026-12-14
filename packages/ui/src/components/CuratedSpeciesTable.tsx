import { FC, useCallback, useState } from 'react';
import { SpeciesTab } from './SpeciesTab';
import { NewAdditionsTab } from './NewAdditionsTab';
import { TaxonChangesTab } from './TaxonChangesTab';
import { formatDate } from '../utils/helpers';
import { CuratedSpeciesDataMinified } from '@ecophilia/inat-curated-species-list-common';
import { NewAddition, TaxonChangeData } from '@ecophilia/inat-curated-species-list-tools';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { useChecklistLocation } from './hooks/useChecklistLocation';

export interface CuratedSpeciesTableProps {
  readonly speciesDataUrl?: string;
  readonly initialSpeciesData?: CuratedSpeciesDataMinified;
  readonly curatorUsernames: string[];
  readonly placeId: number;
  readonly showLastGeneratedDate: boolean;
  readonly showRowNumbers?: boolean;
  readonly showReviewerCount?: boolean;
  readonly showNewAdditions?: boolean;
  readonly newAdditionsDataUrl?: string;
  readonly initialNewAdditionsData?: NewAddition[];
  readonly showTaxonChanges?: boolean;
  readonly taxonChangesDataUrl?: string;
  readonly initialTaxonChangesData?: Record<string, TaxonChangeData[]>;

  readonly tabText?: {
    readonly speciesTab?: any;
    readonly newAdditionsTab?: any;
    readonly taxonChangesTab?: any;
  };
}

export const CuratedSpeciesTable: FC<CuratedSpeciesTableProps> = ({
  speciesDataUrl,
  initialSpeciesData,
  curatorUsernames,
  placeId,
  showLastGeneratedDate,
  showRowNumbers = true,
  showReviewerCount = false,
  showNewAdditions,
  newAdditionsDataUrl,
  initialNewAdditionsData,
  showTaxonChanges,
  taxonChangesDataUrl,
  initialTaxonChangesData,
  tabText = {},
}) => {
  const { state, update, error: bookmarkError } = useChecklistLocation();
  const setTabIndex = (tab: number) => update((current) => ({ ...current, tab }));
  const [lastGenerated, setLastGeneratedDate] = useState('');
  const hasNewAdditions = showNewAdditions && (newAdditionsDataUrl || initialNewAdditionsData);
  const hasTaxonChanges = showTaxonChanges && (taxonChangesDataUrl || initialTaxonChangesData);
  const tabIndex = (state.tab === 1 && !hasNewAdditions) || (state.tab === 2 && !hasTaxonChanges) ? 0 : state.tab;

  const onLoadSpeciesData = useCallback((data: CuratedSpeciesDataMinified) => {
    setLastGeneratedDate(formatDate(data.dateGenerated));
  }, []);

  const getTabs = () => {
    // if we're only showing curated species, don't show any tabs
    if (!hasNewAdditions && !hasTaxonChanges) {
      return null;
    }

    const speciesTabClass = tabIndex === 0 ? 'icsl-tab-selected' : '';
    const newAdditionsTabClass = tabIndex === 1 ? 'icsl-tab-selected' : '';
    const taxonChangesTabClass = tabIndex === 2 ? 'icsl-tab-selected' : '';

    return (
      <Box
        sx={{
          position: 'relative',
          '@media (width < 600px)': {
            '& .icsl-last-generated-date': { display: 'none' },
            '& .icsl-tabs li': { paddingLeft: '8px', paddingRight: '8px' },
          },
        }}
      >
        {showLastGeneratedDate && lastGenerated && (
          <div className="icsl-last-generated-date">
            Last generated: <span>{lastGenerated}</span>
          </div>
        )}
        <ul className="icsl-tabs">
          <li className={speciesTabClass} onClick={() => setTabIndex(0)}>
            <button>Species</button>
          </li>
          {hasNewAdditions && (
            <li className={newAdditionsTabClass} onClick={() => setTabIndex(1)}>
              <button>New Additions</button>
            </li>
          )}
          {hasTaxonChanges && (
            <li className={taxonChangesTabClass} onClick={() => setTabIndex(2)}>
              <button>Taxon Changes</button>
            </li>
          )}
        </ul>
      </Box>
    );
  };

  return (
    <>
      {bookmarkError && <Alert severity="error">{bookmarkError}</Alert>}
      {getTabs()}

      <div style={{ display: tabIndex === 0 ? 'block' : 'none' }}>
        <SpeciesTab
          dataUrl={speciesDataUrl}
          initialData={initialSpeciesData}
          onLoad={onLoadSpeciesData}
          curatorUsernames={curatorUsernames}
          placeId={placeId}
          showRowNumbers={showRowNumbers}
          showReviewerCount={showReviewerCount}
          tabText={tabText.speciesTab}
          additionsDataUrl={hasNewAdditions ? newAdditionsDataUrl : undefined}
          initialAdditionsData={hasNewAdditions ? initialNewAdditionsData : undefined}
        />
      </div>

      {hasNewAdditions && (
        <div style={{ display: tabIndex === 1 ? 'block' : 'none' }}>
          <NewAdditionsTab
            dataUrl={newAdditionsDataUrl}
            initialData={initialNewAdditionsData}
            showRowNumbers={showRowNumbers}
          />
        </div>
      )}

      {hasTaxonChanges && (
        <div style={{ display: tabIndex === 2 ? 'block' : 'none' }}>
          <TaxonChangesTab
            dataUrl={taxonChangesDataUrl}
            initialData={initialTaxonChangesData}
            showRowNumbers={showRowNumbers}
          />
        </div>
      )}
    </>
  );
};
