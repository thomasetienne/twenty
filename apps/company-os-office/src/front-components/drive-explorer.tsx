import { useEffect, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { useColorScheme } from 'twenty-sdk/front-component';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import 'twenty-ui/style.css';
import './drive-mode.css';

const DRIVE_ROUTE = '/s/agent-office/drive';

type DriveExplorerProps = { location: 'files' | 'trash' };

export const DriveExplorer = ({ location }: DriveExplorerProps) => {
  const scheme = useColorScheme();
  const [revision, setRevision] = useState(0);
  const [browser, setBrowser] = useState<string>();
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    void new RestApiClient().post<{ browser?: string; error?: string }>(DRIVE_ROUTE, { action: 'session' })
      .then(({ browser: url, error: detail }) => {
        if (!current) return;
        if (url) setBrowser(url);
        else setError(detail ?? 'Le Drive est indisponible.');
      })
      .catch(() => { if (current) setError('Impossible d’ouvrir le Drive.'); });
    return () => { current = false; };
  }, [revision]);

  const retry = () => {
    setError('');
    setRevision((value) => value + 1);
  };

  return (
    <section className="company-drive-explorer" aria-label="Explorateur de fichiers" aria-busy={!isReady && !error}>
      {!isReady && (error ? (
        <div className="company-drive-error">
          <InlineBanner status="warning">{error}</InlineBanner>
          <Button size="sm" onClick={retry}>Réessayer</Button>
        </div>
      ) : (
        <div className="company-drive-skeleton" aria-hidden="true">
          <div className="company-drive-skeleton-toolbar"><span /><span /></div>
          <div className="company-drive-skeleton-table"><span /><span /><span /></div>
        </div>
      ))}
      {browser && (
        <iframe
          title={location === 'trash' ? 'Fichiers dans la corbeille' : 'Fichiers de l’agence'}
          src={`${browser}&embedded=1&location=${location}&theme=${scheme}`}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-downloads"
          className={isReady ? 'company-drive-frame company-drive-frame-ready' : 'company-drive-frame'}
          style={{ colorScheme: scheme }}
          onLoad={() => setIsReady(true)}
        />
      )}
    </section>
  );
};
