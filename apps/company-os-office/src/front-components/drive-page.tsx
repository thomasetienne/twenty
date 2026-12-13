import { useEffect, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { useColorScheme } from 'twenty-sdk/front-component';
import { Button } from 'twenty-ui/primitives/input';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { Text } from 'twenty-ui/primitives/typography';
import 'twenty-ui/style.css';

import { DRIVE_COMPONENT_ID } from 'src/page-layouts/drive-page.page-layout';
const DRIVE_ROUTE = '/s/agent-office/drive';

const DrivePage = () => {
  const scheme = useColorScheme();
  const [revision, setRevision] = useState(0);
  const [browser, setBrowser] = useState<string>();
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    setBrowser(undefined);
    void new RestApiClient().post<{ browser?: string; error?: string }>(DRIVE_ROUTE, { action: 'session' })
      .then(({ browser: url, error: detail }) => {
        if (!current) return;
        if (!url) { setError(detail ?? 'Le Drive est indisponible.'); return; }
        setBrowser(url + '&theme=' + (scheme === 'dark' ? 'dark' : 'light'));
      })
      .catch(() => { if (current) setError('Impossible d’ouvrir le Drive.'); });
    return () => { current = false; };
  }, [revision, scheme]);

  if (!browser) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 16 }}>
      {error ? <><InlineBanner status="warning">{error}</InlineBanner><Button onClick={() => setRevision((value) => value + 1)}>Réessayer</Button></>
        : <Text size="sm" color="secondary">Ouverture du Drive…</Text>}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <iframe title="Drive de l’agence" src={browser} referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-downloads"
        style={{ border: 0, display: 'block', height: 'max(510px, calc(100dvh - 106px))', width: '100%' }} />
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: DRIVE_COMPONENT_ID,
  name: 'office-drive-page',
  description: 'Explorateur des fichiers privés de l’agence.',
  component: DrivePage,
});
