import { useCallback, useState } from 'react';
import { NewAddition, TaxonChangeData } from '@ecophilia/inat-curated-species-list-tools';
import type { CuratedSpeciesTableProps } from '@ecophilia/inat-curated-species-list-ui';
import {
  getMainSettings,
  getSpeciesData,
  getNewAdditionsData,
  getTaxonChangesData,
} from '../../../api/api';
import type { ProjectSettingsData } from '../../../types';

type ChecklistSettings = {
  placeId: number;
  curatorUsernames: string[];
};

export const useChecklistData = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speciesData, setSpeciesData] = useState<CuratedSpeciesTableProps['initialSpeciesData'] | null>(null);
  const [newAdditionsData, setNewAdditionsData] = useState<NewAddition[] | null>(null);
  const [taxonChangesData, setTaxonChangesData] = useState<Record<string, TaxonChangeData[]> | null>(null);
  const [settings, setSettings] = useState<ChecklistSettings | null>(null);
  const [newAdditionsEnabled, setNewAdditionsEnabled] = useState(false);
  const [taxonChangesEnabled, setTaxonChangesEnabled] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [settingsResp, speciesResp] = await Promise.all([getMainSettings(), getSpeciesData()]);

      const { settings: mainSettings } = (await settingsResp.json()) as { settings: ProjectSettingsData };

      if (!mainSettings?.placeId) {
        setError('Project settings not configured. Please set placeId and curators in Settings → Project settings.');
        return;
      }

      if (speciesResp.ok) {
        setSpeciesData((await speciesResp.json()) as CuratedSpeciesTableProps['initialSpeciesData']);
      } else {
        setSpeciesData(null);
      }

      const curatorUsernames = mainSettings.curators
        ? mainSettings.curators
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : [];

      setSettings({ placeId: mainSettings.placeId, curatorUsernames });

      setNewAdditionsEnabled(mainSettings.newAdditionsEnabled);
      setTaxonChangesEnabled(mainSettings.taxonChangesEnabled);

      if (mainSettings.newAdditionsEnabled) {
        const naResp = await getNewAdditionsData();
        if (naResp.ok) {
          setNewAdditionsData(await naResp.json());
        } else {
          setNewAdditionsData(null);
        }
      } else {
        setNewAdditionsData(null);
      }

      if (mainSettings.taxonChangesEnabled) {
        const taxonResp = await getTaxonChangesData();
        if (taxonResp.ok) {
          setTaxonChangesData(await taxonResp.json());
        } else {
          setTaxonChangesData(null);
        }
      } else {
        setTaxonChangesData(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    error,
    speciesData,
    newAdditionsData,
    taxonChangesData,
    settings,
    newAdditionsEnabled,
    taxonChangesEnabled,
    loadData,
  };
};
