import { useEffect, useRef, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { useColorScheme, useLocation } from 'twenty-sdk/front-component';
import { IconArrowLeft } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { Text } from 'twenty-ui/primitives/typography';
import 'twenty-ui/style.css';
import './drive-mode.css';

import { DRIVE_COMPONENT_ID } from 'src/page-layouts/drive-page.page-layout';
const DRIVE_ROUTE = '/s/agent-office/drive';

const DrivePage = () => {
  const scheme = useColorScheme();
  const pathname = useLocation()?.pathname;
  const entryPath = useRef(pathname);
  if (!entryPath.current && pathname) entryPath.current = pathname;
  const isDriveActive = !pathname || pathname === entryPath.current;
  const [revision, setRevision] = useState(0);
  const [browser, setBrowser] = useState<string>();
  const [error, setError] = useState('');
  const back = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (isDriveActive) back.current?.focus();
  }, [isDriveActive]);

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

  if (!isDriveActive) return null;

  return (
    <section className="company-drive-mode" role="dialog" aria-modal="true" aria-label="Drive de l’agence">
      <div className="company-drive-stage">
        {browser ? (
          <iframe title="Explorateur de fichiers" src={browser} referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-downloads" className="company-drive-frame" />
        ) : (
          <div className="company-drive-load">
            {error ? <><InlineBanner status="warning">{error}</InlineBanner><Button onClick={() => setRevision((value) => value + 1)}>Réessayer</Button></>
              : <Text size="sm" color="secondary">Ouverture du Drive…</Text>}
          </div>
        )}
      </div>
      <footer className="company-drive-return">
        <Button size="sm" variant="ghost" startIcon={<IconArrowLeft size={16} />}
          nativeButton={false} render={<a ref={back} href="/" />}>Retour au CRM</Button>
      </footer>
    </section>
  );
};

export default defineFrontComponent({
  universalIdentifier: DRIVE_COMPONENT_ID,
  name: 'office-drive-page',
  description: 'Explorateur des fichiers privés de l’agence.',
  component: DrivePage,
});
