import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ChonkyActions as actions, ChonkyIconName as icons, FullFileBrowser, ToolbarButton,
  FileSidebar, FileSidebarItem, FileSidebarSection, FileSidebarFavorites, FileSidebarRecent,
  defineFileAction,
} from 'chonky2';
import './style.css';

const params = new URLSearchParams(location.hash.slice(1));
const session = params.get('session');
const dark = params.get('theme') === 'dark' || (!params.has('theme') && matchMedia('(prefers-color-scheme: dark)').matches);
const root = { id: 'root', name: 'Fichiers', isDir: true };
const trash = { id: 'trash', name: 'Corbeille', isDir: true, droppable: false };
const initial = { entries: [], folders: [], breadcrumbs: [], maxBytes: 90 * 1024 * 1024 };
const fetchDrive = async (action, input = {}) => {
  const response = await fetch(new URL('/drive', location.href), {
    method: 'POST',
    credentials: 'omit',
    headers: { Authorization: 'Bearer ' + session, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...input }),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error ?? 'Le Drive est indisponible.');
  return result;
};
const asFile = (entry, locked) => ({
  ...entry,
  isDir: entry.kind === 'folder',
  modDate: entry.updatedAt,
  draggable: !locked,
  renamable: !locked,
  droppable: !locked && entry.kind === 'folder',
  ...(locked ? { openable: false } : {}),
});
const Restore = defineFileAction({
  id: 'agency-restore', requiresSelection: true,
  button: { name: 'Restaurer', toolbar: true, contextMenu: true, icon: icons.folder },
});
const Preview = defineFileAction({
  id: 'agency-preview', requiresSelection: true,
  button: { name: 'Aperçu', contextMenu: true, icon: icons.info },
});
const CopyPath = defineFileAction({
  id: 'agency-copy-path', requiresSelection: true,
  button: { name: 'Copier le chemin', contextMenu: true, icon: icons.copy },
});
const liveActions = [
  actions.CreateFolder, actions.UploadFiles, actions.RenameFile, actions.DownloadFiles,
  actions.CopyFiles, actions.CutFiles, actions.PasteFiles, actions.DeleteFiles,
  actions.AddToFavorites, actions.RemoveFromFavorites, Preview, CopyPath,
];
const i18n = {
  locale: 'fr-FR',
  messages: {
    'chonky.toolbar.searchPlaceholder': 'Rechercher dans le Drive',
    'chonky.toolbar.clearSearch': 'Effacer la recherche',
    'chonky.toolbar.toggleSidebar': 'Emplacements',
    'chonky.toolbar.moreActions': 'Plus d’actions',
    'chonky.toolbar.selectAll': 'Tout sélectionner',
    'chonky.toolbar.cancelSelection': 'Annuler',
    'chonky.fileList.nothingToShow': 'Aucun fichier à afficher',
    'chonky.fileList.loading': 'Chargement…',
    'chonky.fileList.nameColumn': 'Nom',
    'chonky.fileList.typeColumn': 'Type',
    'chonky.fileList.sizeColumn': 'Taille',
    'chonky.fileList.dateColumn': 'Modifié',
    'chonky.sidebar.favorites': 'Favoris',
    'chonky.sidebar.favoritesDropHint': 'Dépose des dossiers ici',
    'chonky.sidebar.removeFavorite': 'Retirer des favoris',
    'chonky.sidebar.recent': 'Récents',
    'chonky.sidebar.recentEmpty': 'Les fichiers ouverts apparaissent ici',
    'chonky.sidebar.removeRecent': 'Retirer des fichiers récents',
    'chonky.actions.go_back.button.name': 'Précédent',
    'chonky.actions.go_forward.button.name': 'Suivant',
    'chonky.actions.open_parent_folder.button.name': 'Dossier parent',
    'chonky.actions.enable_list_view.button.name': 'Vue en liste',
    'chonky.actions.enable_grid_view.button.name': 'Vue en grille',
    'chonky.actions.add_to_favorites.button.name': 'Ajouter aux favoris',
    'chonky.actions.remove_from_favorites.button.name': 'Retirer des favoris',
    'chonky.actions.create_folder.button.name': 'Nouveau dossier',
    'chonky.actions.upload_files.button.name': 'Importer',
    'chonky.actions.upload_files.button.tooltip': 'Importer des fichiers',
    'chonky.actions.download_files.button.name': 'Télécharger',
    'chonky.actions.rename_file.button.name': 'Renommer',
    'chonky.actions.delete_files.button.name': 'Mettre à la corbeille',
    'chonky.actions.copy_files.button.name': 'Copier',
    'chonky.actions.cut_files.button.name': 'Couper',
    'chonky.actions.paste_files.button.name': 'Coller',
  },
};
const describeError = (reason) => reason instanceof Error ? reason.message : 'L’opération a échoué.';
const canReadText = (file) => file.size <= 250_000 &&
  (file.mime?.startsWith('text/') || /\.(csv|tsv|md|json|txt|log)$/i.test(file.name));

const Drive = () => {
  const [folder, setFolder] = useState(root.id);
  const [listing, setListing] = useState(initial);
  const [loading, setLoading] = useState(Boolean(session));
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(session ? '' : 'Ouvre le Drive depuis le Bureau des agents de Twenty.');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [preview, setPreview] = useState(null);
  const [showInfo, setShowInfo] = useState(false);
  const chooser = useRef(null);
  const previewDialog = useRef(null);
  const thumbnailCache = useRef(new Map());
  const isTrash = folder === trash.id;

  const refresh = () => setRevision((value) => value + 1);
  useEffect(() => {
    if (!session) return;
    let current = true;
    setLoading(true);
    fetchDrive('list', { parent: isTrash ? root.id : folder, trash: isTrash, search: isTrash ? '' : search })
      .then((result) => { if (current) setListing(result); })
      .catch((reason) => { if (current) setError(describeError(reason)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [folder, isTrash, revision, search]);

  useEffect(() => {
    if (preview && !previewDialog.current?.open) previewDialog.current?.showModal();
    if (!preview && previewDialog.current?.open) previewDialog.current.close();
  }, [preview]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== 'Space' || selected.length !== 1 || isTrash || preview ||
        event.target?.closest('input, textarea, select, button')) return;
      const item = listing.entries.find(({ id }) => id === selected[0]);
      if (item?.kind === 'file') { event.preventDefault(); void openPreview(item); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected, listing, isTrash, preview]);

  const files = useMemo(() => listing.entries.map((entry) => asFile(entry, isTrash)), [listing, isTrash]);
  const chain = useMemo(() => isTrash ? [trash] : [root, ...listing.breadcrumbs.map((entry) => ({ ...entry, isDir: true }))], [listing, isTrash]);
  const rootFolders = useMemo(() => listing.folders.filter(({ parent }) => parent === root.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((entry) => asFile(entry, false)), [listing]);
  const selectedFile = selected.length === 1 ? files.find(({ id }) => id === selected[0]) : null;
  const showUploadEmpty = !loading && !working && files.length === 0 && !error && !isTrash && !search;

  const run = async (job, success) => {
    if (working) return;
    setWorking(true);
    setError('');
    try {
      await job();
      setNotice(success ?? '');
    } catch (reason) {
      setError(describeError(reason));
      setNotice('');
    } finally {
      setWorking(false);
      refresh();
    }
  };

  const linksFor = (file) => fetchDrive('links', { id: file.id });
  const thumbnail = async (file) => {
    if (!file?.mime?.startsWith('image/') || isTrash) return null;
    const cached = thumbnailCache.current.get(file.id);
    if (cached && Date.now() - cached.at < 240_000) return cached.value;
    const value = linksFor(file).then(({ preview: url }) => url).catch(() => null);
    thumbnailCache.current.set(file.id, { at: Date.now(), value });
    return value;
  };

  const openPreview = async (file) => {
    if (!file || file.isDir || file.kind === 'folder') return;
    setPreview({ file, loading: true });
    try {
      const links = await linksFor(file);
      const text = canReadText(file) ? await fetch(links.download, { credentials: 'omit' }).then(async (response) => {
        if (!response.ok) throw new Error('Impossible de lire ce fichier.');
        return response.text();
      }) : undefined;
      setPreview((current) => current?.file.id === file.id ? { file, links, text } : current);
    } catch (reason) {
      setPreview((current) => current?.file.id === file.id ? { file, error: describeError(reason) } : current);
    }
  };

  const downloads = async (items) => {
    const all = items.filter(({ isDir }) => !isDir);
    if (!all.length) return;
    if (all.length === 1) {
      const file = all[0];
      const { download } = await linksFor(file);
      const link = document.createElement('a');
      link.href = download;
      link.download = file.name;
      link.referrerPolicy = 'no-referrer';
      link.click();
      return;
    }
    const links = await Promise.all(all.map(async (file) => ({ file, ...(await linksFor(file)) })));
    setPreview({ file: { name: 'Télécharger la sélection' }, batch: links });
  };

  const upload = (items, parent = folder) => {
    const entries = Array.from(items ?? []);
    if (!entries.length || parent === trash.id) return;
    void run(async () => {
      const failures = [];
      for (const [index, file] of entries.entries()) {
        setNotice(`Import ${index + 1}/${entries.length} · ${file.name}`);
        try {
          if (file.size > listing.maxBytes) throw new Error('taille maximale 90 Mo');
          const result = await fetchDrive('prepare', { parent, name: file.name, size: file.size, mime: file.type });
          try {
            const response = await fetch(result.upload, { method: 'PUT', body: file, credentials: 'omit' });
            if (!response.ok) {
              const problem = await response.json().catch(() => ({}));
              throw new Error(problem.error ?? 'dépôt interrompu');
            }
          } catch (reason) {
            try { await fetchDrive('finish', { id: result.id }); } catch { throw reason; }
          }
        } catch (reason) {
          failures.push(file.name + ' · ' + describeError(reason));
        }
      }
      if (failures.length) throw new Error(failures.join(' · '));
    }, entries.length === 1 ? 'Fichier importé.' : `${entries.length} fichiers importés.`);
  };

  const action = ({ id, payload, state }) => {
    const selection = state.selectedFilesForAction ?? [];
    switch (id) {
      case actions.OpenFiles.id: {
        const file = payload.targetFile ?? payload.files[0];
        if (file?.isDir && (!isTrash || file.id === root.id)) {
          setSelected([]); setError(''); setSearch(''); setFolder(file.id);
        } else if (file?.isDir && file.id === trash.id) {
          setSelected([]); setError(''); setSearch(''); setFolder(trash.id);
        } else if (file && !isTrash) void openPreview(file);
        break;
      }
      case actions.ChangeSearch.id: setSearch(payload.searchString); break;
      case actions.ChangeSelection.id: setSelected([...payload.selection]); break;
      case actions.CreateFolder.id: {
        const occupied = new Set(listing.entries.map(({ name }) => name.toLowerCase()));
        let name = 'Nouveau dossier';
        for (let count = 2; occupied.has(name.toLowerCase()); count++) name = 'Nouveau dossier ' + count;
        void run(() => fetchDrive('mkdir', { parent: folder, name }), 'Dossier créé.');
        break;
      }
      case actions.UploadFiles.id: if (!working) chooser.current?.click(); break;
      case actions.DropFiles.id: upload(payload.files, payload.destination?.id ?? folder); break;
      case actions.ChangeFileName.id: void run(() => fetchDrive('rename', { id: payload.file.id, name: payload.name }), 'Nom mis à jour.'); break;
      case actions.MoveFiles.id:
      case actions.CopyFilesTo.id: {
        const mode = id === actions.MoveFiles.id ? 'move' : 'copy';
        if (payload.destination?.id === trash.id) return;
        void run(async () => {
          for (const item of payload.files) await fetchDrive(mode, { id: item.id, parent: payload.destination.id });
        }, mode === 'move' ? 'Déplacement terminé.' : 'Copie terminée.');
        break;
      }
      case actions.DeleteFiles.id:
      case Restore.id:
        void run(async () => {
          for (const item of selection) await fetchDrive(id === Restore.id ? 'restore' : 'trash', { id: item.id });
        }, id === Restore.id ? 'Sélection restaurée.' : 'Sélection placée dans la corbeille.');
        break;
      case actions.DownloadFiles.id:
        void downloads(selection).catch((reason) => setError(describeError(reason)));
        break;
      case Preview.id: void openPreview(selection[0]); break;
      case CopyPath.id: {
        const text = selection.map(({ path }) => path).join('\n');
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).then(() => setNotice('Chemin copié.'), () => setPreview({ file: { name: 'Chemin des fichiers' }, text }));
        } else setPreview({ file: { name: 'Chemin des fichiers' }, text });
        break;
      }
    }
  };

  return (
    <main className={dark ? 'drive drive-dark' : 'drive'}>
      <input ref={chooser} type="file" multiple hidden onChange={(event) => { upload(event.target.files); event.target.value = ''; }} />
      {(notice || error) && <div className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>
        <span>{error || notice}</span><button aria-label="Fermer le message" onClick={() => { setError(''); setNotice(''); }}>×</button>
      </div>}
      <div className="drive-content">
        <div className={showUploadEmpty ? "explorer explorer-upload-empty" : "explorer"}>
          <FullFileBrowser files={files} folderChain={chain} onFileAction={action}
            loading={loading || working} darkMode={dark} i18n={i18n}
            thumbnailGenerator={thumbnail}
            defaultFileViewActionId={actions.EnableListView.id}
            disableDragAndDrop={isTrash}
            fileActions={isTrash ? [Restore] : liveActions}
            sidebar={<FileSidebar>
              <FileSidebarItem folder={root} label="Tous les fichiers" icon={icons.home} onClick={() => { setError(''); setSearch(''); setFolder(root.id); }} />
              <FileSidebarFavorites />
              <FileSidebarRecent />
              <FileSidebarSection id="folders" title="Dossiers">
                {rootFolders.map((item) => <FileSidebarItem key={item.id} folder={item} />)}
              </FileSidebarSection>
              <FileSidebarItem folder={trash} icon={icons.trash} active={isTrash} onClick={() => { setError(''); setSearch(''); setFolder(trash.id); }} />
            </FileSidebar>}
            toolbarEnd={<>
              <ToolbarButton icon={icons.refresh} iconOnly text="Actualiser" onClick={() => { setError(''); refresh(); }} />
              <ToolbarButton icon={icons.info} iconOnly text="Afficher les informations" onClick={() => setShowInfo((value) => !value)} />
            </>}
          />
          {showUploadEmpty && <div className="empty">
            <span>Dépose tes fichiers dans ce dossier</span>
            <button type="button" onClick={() => chooser.current?.click()}>Importer des fichiers</button>
          </div>}
        </div>
        {showInfo && <aside className="inspector">
          <h2>Informations</h2>
          {selectedFile ? <>
            <h3>{selectedFile.name}</h3>
            <p>{selectedFile.path}</p>
            <dl><dt>Modifié</dt><dd>{new Date(selectedFile.updatedAt).toLocaleDateString('fr-FR')}</dd>
              <dt>Type</dt><dd>{selectedFile.isDir ? 'Dossier' : selectedFile.mime || 'Fichier'}</dd>
              {selectedFile.size !== undefined && <><dt>Octets</dt><dd>{selectedFile.size.toLocaleString('fr-FR')}</dd></>}
            </dl>
            {!selectedFile.isDir && !isTrash && <button onClick={() => void openPreview(selectedFile)}>Aperçu</button>}
          </> : <p>{selected.length ? selected.length + ' éléments sélectionnés' : 'Sélectionne un fichier ou un dossier.'}</p>}
        </aside>}
      </div>
      <dialog ref={previewDialog} onClose={() => setPreview(null)} aria-label="Aperçu du fichier">
        {preview && <article>
          <header><h2>{preview.file.name}</h2><button aria-label="Fermer l’aperçu" onClick={() => setPreview(null)}>×</button></header>
          {preview.loading && <p>Chargement…</p>}
          {preview.error && <p role="alert">{preview.error}</p>}
          {preview.links?.preview && <img src={preview.links.preview} alt={preview.file.name} />}
          {preview.text !== undefined && <pre tabIndex={0}>{preview.text}</pre>}
          {preview.links && <footer><a className="primary" href={preview.links.download} download={preview.file.name} referrerPolicy="no-referrer">Télécharger</a></footer>}
          {preview.batch && <ul>{preview.batch.map(({ file, download }) => <li key={file.id}><a href={download} download={file.name} referrerPolicy="no-referrer">{file.name}</a></li>)}</ul>}
        </article>}
      </dialog>
    </main>
  );
};

createRoot(document.getElementById('drive')).render(<Drive />);
