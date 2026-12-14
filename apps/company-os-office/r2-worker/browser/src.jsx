import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ChonkyActions as actions, ChonkyIconName as icons, FileBrowser, FileContextMenu, FileList, FileNavbar, FileStatusBar,
  FileSidebar, FileSidebarItem, FileSidebarSection, FileSidebarFavorites, FileSidebarRecent,
  defineFileAction,
} from 'chonky2';
import {
  IconArrowLeft, IconArrowRight, IconArrowUp, IconArrowsSort, IconChevronDown,
  IconChevronRight, IconCopy, IconDotsVertical, IconDownload, IconFile, IconFolder,
  IconFolderOpen, IconFolderPlus, IconHistory, IconHome, IconInfoCircle, IconLayoutGrid,
  IconList, IconLoader, IconMinus, IconPencil, IconPhoto, IconRefresh, IconSearch,
  IconSquareCheck, IconStar, IconTrash, IconUpload, IconX,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { ThemeProvider } from 'twenty-ui/theme';
import 'twenty-ui/style.css';
import 'twenty-ui/theme-light.css';
import 'twenty-ui/theme-dark.css';
import './style.css';

const nativeIcons = {
  [icons.loading]: IconLoader, [icons.dropdown]: IconChevronDown,
  [icons.openFiles]: IconFolderOpen, [icons.openParentFolder]: IconArrowUp,
  [icons.goBack]: IconArrowLeft, [icons.goForward]: IconArrowRight,
  [icons.copy]: IconCopy, [icons.search]: IconSearch, [icons.sortAsc]: IconArrowsSort,
  [icons.sortDesc]: IconArrowsSort, [icons.list]: IconList, [icons.compact]: IconList,
  [icons.smallThumbnail]: IconLayoutGrid, [icons.largeThumbnail]: IconLayoutGrid,
  [icons.folder]: IconFolder, [icons.folderOpen]: IconFolderOpen,
  [icons.folderCreate]: IconFolderPlus, [icons.folderChainSeparator]: IconChevronRight,
  [icons.rename]: IconPencil, [icons.close]: IconX, [icons.favorite]: IconStar,
  [icons.unfavorite]: IconStar, [icons.recent]: IconHistory, [icons.sectionToggle]: IconChevronRight,
  [icons.sidebar]: IconList, [icons.more]: IconDotsVertical, [icons.trash]: IconTrash,
  [icons.download]: IconDownload, [icons.upload]: IconUpload, [icons.info]: IconInfoCircle,
  [icons.refresh]: IconRefresh, [icons.home]: IconHome, [icons.image]: IconPhoto,
  [icons.checked]: IconSquareCheck, [icons.checkedSome]: IconMinus,
};

const DriveIcon = ({ icon, className = '', size, spin, style }) => {
  const Mark = nativeIcons[icon];
  if (icon === icons.unchecked) return <span className="drive-unchecked" aria-hidden="true" />;
  if (!Mark && [icons.cut, icons.paste, icons.dndDragging, icons.dndCanDrop, icons.dndCannotDrop].includes(icon)) {
    const Fallback = icon === icons.cut ? IconPencil : icon === icons.paste ? IconCopy
      : icon === icons.dndCannotDrop ? IconX : IconArrowRight;
    return <Fallback size={size ?? '1em'} className={className} style={style} aria-hidden="true" />;
  }
  const Component = Mark ?? IconFile;
  return <Component size={size ?? '1em'} className={className + (spin ? ' drive-icon-spin' : '')} style={style} aria-hidden="true" />;
};

const params = new URLSearchParams(location.hash.slice(1));
const session = params.get('session');
const embedded = params.get('embedded') === '1';
const opensTrash = params.get('location') === 'trash';
const readDarkMode = () => {
  const theme = new URLSearchParams(location.hash.slice(1)).get('theme');
  return theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
const root = { id: 'root', name: 'Fichiers', isDir: true };
const trash = { id: 'trash', name: 'Corbeille', isDir: true, droppable: false };
const initial = { entries: [], folders: [], breadcrumbs: [] };
const fetchDrive = async (action, input = {}) => {
  const response = await fetch(new URL('/drive', location.href), {
    method: 'POST',
    credentials: 'omit',
    headers: { Authorization: 'Bearer ' + session, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...input }),
  });
  const result = await response.json();
  if (!response.ok || result.error) {
    throw Object.assign(new Error(result.error ?? 'Le Drive est indisponible.'), { pendingUpload: result.pendingUpload });
  }
  return result;
};
const asFile = (entry, locked) => ({
  ...entry,
  isDir: entry.kind === 'folder',
  color: entry.kind === 'folder' ? 'var(--t-color-blue)' :
    entry.mime?.startsWith('image/') ? 'var(--t-color-purple)' :
    entry.mime?.startsWith('video/') ? 'var(--t-color-pink)' :
    entry.mime === 'application/pdf' ? 'var(--t-color-red)' : 'var(--t-font-color-secondary)',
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
    'chonky.fileEntry.folderType': 'Dossier',
    'chonky.fileEntry.fileType': 'Fichier {extension}',
    'chonky.fileEntry.folderItemCount': '{count, plural, one {# élément} other {# éléments}}',
    'chonky.toolbar.visibleFileCount': '{fileCount, plural, =0 {Aucun élément} one {# élément} other {# éléments}}',
    'chonky.toolbar.selectedFileCount': '{fileCount, plural, =0 {} one {# sélectionné} other {# sélectionnés}}',
    'chonky.toolbar.hiddenFileCount': '{fileCount, plural, =0 {} one {# masqué} other {# masqués}}',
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
const transferSize = (bytes) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
  .format(bytes / 1024 ** 2) + ' Mio';
const send = (url, method, data, progress) => new Promise((resolve, reject) => {
  const request = new XMLHttpRequest();
  request.open(method, url);
  if (progress) request.upload.onprogress = ({ loaded }) => progress(loaded);
  request.onload = () => {
    let result;
    try { result = JSON.parse(request.responseText); } catch { /* empty or non-JSON response */ }
    if (request.status >= 200 && request.status < 300) return resolve(result);
    const error = new Error(result?.error ?? 'Transfert interrompu.');
    error.retryable = request.status === 429 || request.status >= 500;
    reject(error);
  };
  request.onerror = () => reject(Object.assign(new Error('Connexion interrompue.'), { retryable: true }));
  request.send(data);
});
const retryTransfer = async (sendRequest) => {
  for (let attempt = 0; ; attempt++) {
    try { return await sendRequest(); }
    catch (error) {
      if (!error.retryable || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
  }
};
const uploadFile = async (file, target, progress) => {
  if (!target.partBytes) {
    try { await send(target.upload, 'PUT', file, progress); }
    catch (reason) {
      try { await fetchDrive('finish', { id: target.id }); } catch { throw reason; }
    }
    return;
  }
  const parts = [];
  try {
    for (let offset = 0; offset < file.size; offset += target.partBytes) {
      const url = new URL(target.upload);
      url.searchParams.set('part', String(parts.length + 1));
      const chunk = file.slice(offset, offset + target.partBytes);
      const part = await retryTransfer(() => send(url, 'PUT', chunk, (loaded) => progress(offset + loaded)));
      parts.push(part);
      progress(offset + chunk.size);
    }
    await retryTransfer(() => send(target.upload, 'POST', JSON.stringify(parts)));
  } catch (reason) {
    await send(target.upload, 'DELETE').catch(() => {});
    throw reason;
  }
};
const canReadText = (file) => file.size <= 250_000 &&
  (file.mime?.startsWith('text/') || /\.(csv|tsv|md|json|txt|log)$/i.test(file.name));

const Drive = ({ dark }) => {
  const [folder, setFolder] = useState(opensTrash ? trash.id : root.id);
  const [listing, setListing] = useState(initial);
  const [loading, setLoading] = useState(Boolean(session));
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(session ? '' : 'Ouvre le Drive depuis la navigation de Twenty.');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(null);
  const [uploadConflict, setUploadConflict] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]);
  const [preview, setPreview] = useState(null);
  const [showInfo, setShowInfo] = useState(false);
  const [view, setView] = useState('list');
  const fileBrowser = useRef(null);
  const locationsMenu = useRef(null);
  const chooser = useRef(null);
  const previewDialog = useRef(null);
  const uploadDialog = useRef(null);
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
    if (uploadConflict && !uploadDialog.current.open) {
      uploadDialog.current.returnValue = '';
      uploadDialog.current.showModal();
    }
  }, [uploadConflict]);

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
  useEffect(() => {
    if (locationsMenu.current) locationsMenu.current.open = false;
  }, [folder]);

  const showUploadEmpty = !loading && !working && files.length === 0 && !error && !isTrash && !search;

  const run = async (job, success) => {
    if (working) return;
    setWorking(true);
    setError('');
    try {
      const message = await job();
      setNotice(typeof message === 'string' ? message : success ?? '');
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
    if (!all.length || downloading) return;
    setDownloading(true);
    setError('');
    try {
      if (all.length === 1) {
        const file = all[0];
        const { download } = await linksFor(file);
        const link = document.createElement('a');
        link.href = download;
        link.download = file.name;
        link.referrerPolicy = 'no-referrer';
        link.click();
        setNotice('Suis le transfert dans les téléchargements de ton navigateur.');
      } else {
        const links = await Promise.all(all.map(async (file) => ({ file, ...(await linksFor(file)) })));
        setPreview({ file: { name: 'Télécharger la sélection' }, batch: links });
      }
    } finally {
      setDownloading(false);
    }
  };

  const upload = (items, parent = folder) => {
    const entries = Array.from(items ?? []);
    if (!entries.length || parent === trash.id) return;
    void run(async () => {
      const failures = [];
      let completed = 0;
      setNotice('');
      for (const [index, file] of entries.entries()) {
        const report = (loaded) => setUploading({ index, count: entries.length, name: file.name, size: file.size, loaded });
        report(0);
        try {
          const input = { parent, name: file.name, size: file.size, mime: file.type };
          let result;
          try {
            result = await fetchDrive('prepare', input);
          } catch (reason) {
            if (!reason.pendingUpload) throw reason;
            setUploading(null);
            const restart = await new Promise((resolve) => setUploadConflict({ name: file.name, resolve }));
            if (!restart) continue;
            report(0);
            result = await fetchDrive('prepare', { ...input, restart: reason.pendingUpload });
          }
          await uploadFile(file, result, report);
          completed++;
        } catch (reason) {
          failures.push(file.name + ' · ' + describeError(reason));
        } finally {
          setUploading(null);
        }
      }
      if (failures.length) throw new Error(failures.join(' · '));
      return completed === 0 ? '' : completed === 1 ? 'Fichier importé.' : `${completed} fichiers importés.`;
    });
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
      case actions.EnableListView.id: setView('list'); break;
      case actions.EnableGridView.id: setView('grid'); break;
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

  const locations = (
    <FileSidebar className="drive-sidebar">
      {!embedded && <div className="drive-workspace-label"><IconFolder size={17} /> Drive</div>}
      <FileSidebarItem folder={root} label="Tous les fichiers" icon={icons.home} onClick={() => {
        if (locationsMenu.current) locationsMenu.current.open = false;
        setError(''); setSearch(''); setFolder(root.id);
      }} />
      <FileSidebarFavorites />
      <FileSidebarRecent />
      <FileSidebarSection id="folders" title="Dossiers">
        {rootFolders.map((item) => <FileSidebarItem key={item.id} folder={item} />)}
      </FileSidebarSection>
      {!embedded && <FileSidebarItem folder={trash} icon={icons.trash} active={isTrash} onClick={() => { setError(''); setSearch(''); setFolder(trash.id); }} />}
    </FileSidebar>
  );

  return (
    <main className={`drive${dark ? ' drive-dark' : ''}${embedded ? ' drive-embedded' : ''}`}>
      <input ref={chooser} type="file" multiple hidden onChange={(event) => { upload(event.target.files); event.target.value = ''; }} />
      <div className="explorer">
        <FileBrowser ref={fileBrowser} files={files} folderChain={chain} onFileAction={action}
          loading={loading || (working && !uploading)} darkMode={dark} i18n={i18n} iconComponent={DriveIcon}
          thumbnailGenerator={thumbnail}
          defaultFileViewActionId={actions.EnableListView.id}
          disableDragAndDrop={isTrash}
          fileActions={isTrash ? [Restore] : liveActions}>
          <div className="drive-layout">
            {!embedded && locations}
            <section className="drive-workspace" aria-label="Explorateur">
              <header className="drive-page-header">
                {embedded && !isTrash ? <details className="drive-locations" ref={locationsMenu} onKeyDown={(event) => {
                  if (event.key === 'Escape') event.currentTarget.open = false;
                }}>
                  <summary><IconFolderOpen size={16} /> Emplacements <IconChevronDown size={14} /></summary>
                  <div className="drive-locations-menu">{locations}</div>
                </details> : embedded ? <span /> : <h1><IconFolder size={17} />{isTrash ? 'Corbeille' : 'Drive'}</h1>}
                <div className="drive-page-actions">
                  <div className="drive-layout-actions" aria-label="Mode d’affichage">
                    <Button size="sm" variant="ghost" aria-label="Vue en liste" aria-pressed={view === 'list'}
                      onClick={() => { void fileBrowser.current?.requestFileAction(actions.EnableListView, undefined); }}><IconList size={16} /></Button>
                    <Button size="sm" variant="ghost" aria-label="Vue en grille" aria-pressed={view === 'grid'}
                      onClick={() => { void fileBrowser.current?.requestFileAction(actions.EnableGridView, undefined); }}><IconLayoutGrid size={16} /></Button>
                  </div>
                  <Button size="sm" variant="ghost" aria-label="Informations" aria-pressed={showInfo}
                    onClick={() => setShowInfo((value) => !value)}><IconInfoCircle size={16} /></Button>
                  <details className="drive-more">
                    <summary aria-label="Autres actions"><IconDotsVertical size={17} /></summary>
                    <div className="drive-more-menu">
                      <button type="button" onClick={(event) => {
                        event.currentTarget.closest('details').open = false; setError(''); refresh();
                      }}><IconRefresh size={15} /> Actualiser</button>
                      {[
                        [actions.SortFilesByName, 'Trier par nom'],
                        [actions.SortFilesByDate, 'Trier par date'],
                        [actions.SortFilesBySize, 'Trier par taille'],
                        ...(isTrash ? [[Restore, 'Restaurer la sélection']] : []),
                      ].map(([command, label]) => (
                        <button key={command.id} type="button" onClick={(event) => {
                          event.currentTarget.closest('details').open = false;
                          void fileBrowser.current?.requestFileAction(command, undefined);
                        }}>{label}</button>
                      ))}
                    </div>
                  </details>
                  {!isTrash && <>
                    <Button size="sm" variant="ghost" aria-label="Nouveau dossier" disabled={working}
                      onClick={() => { void fileBrowser.current?.requestFileAction(actions.CreateFolder, undefined); }}><IconFolderPlus size={16} /></Button>
                    <Button size="sm" color="accent" variant="solid" disabled={working}
                      startIcon={<IconUpload size={15} />} onClick={() => chooser.current?.click()}>Importer</Button>
                  </>}
                </div>
              </header>
              <div className="drive-path"><FileNavbar /></div>
              {uploading && <div className="drive-transfer">
                <div><strong title={uploading.name}>{uploading.name}</strong>
                  <span>{uploading.count > 1 && `${uploading.index + 1}/${uploading.count} · `}
                    {uploading.loaded === uploading.size && uploading.size > 0
                      ? 'Finalisation…' : `${transferSize(uploading.loaded)} / ${transferSize(uploading.size)}`}
                  </span>
                </div>
                <progress aria-label={`Import de ${uploading.name}`} max={uploading.size || 1} value={uploading.loaded} />
              </div>}
              {downloading && <div className="drive-transfer" role="status">Préparation du téléchargement…</div>}
              {(notice || error) && <div className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>
                <span>{error || notice}</span><button aria-label="Fermer le message" onClick={() => { setError(''); setNotice(''); }}>×</button>
              </div>}
              <div className="drive-file-layout">
                <div className={showUploadEmpty ? 'drive-file-area explorer-upload-empty' : 'drive-file-area'}>
                  <FileList />
                  {showUploadEmpty && <div className="empty">
                    <span>Dépose tes fichiers dans ce dossier</span>
                    <Button size="sm" onClick={() => chooser.current?.click()}>Importer des fichiers</Button>
                  </div>}
                </div>
                {showInfo && <aside className="inspector">
                  <header><h2>Informations</h2><Button size="sm" variant="ghost" aria-label="Fermer les informations" onClick={() => setShowInfo(false)}><IconX size={15} /></Button></header>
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
              <FileStatusBar />
            </section>
          </div>
          <FileContextMenu />
        </FileBrowser>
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
      <dialog ref={uploadDialog} aria-labelledby="upload-conflict-title" onClose={(event) => {
        uploadConflict?.resolve(event.currentTarget.returnValue === 'restart');
        setUploadConflict(null);
      }}>
        {uploadConflict && <article>
          <header><h2 id="upload-conflict-title">Import déjà commencé</h2></header>
          <p><strong>{uploadConflict.name}</strong> est encore en cours d’import ou a été interrompu.</p>
          <p>Relancer arrête la tentative précédente et recommence l’envoi depuis le début.</p>
          <footer>
            <Button size="sm" onClick={() => uploadDialog.current.close()}>Fermer</Button>
            <Button size="sm" variant="solid" color="accent"
              onClick={() => uploadDialog.current.close('restart')}>Relancer l’import</Button>
          </footer>
        </article>}
      </dialog>
    </main>
  );
};

const ThemedDrive = () => {
  const [dark, setDark] = useState(readDarkMode);
  useEffect(() => {
    const updateTheme = () => setDark(readDarkMode());
    window.addEventListener('hashchange', updateTheme);
    return () => window.removeEventListener('hashchange', updateTheme);
  }, []);

  return <ThemeProvider colorScheme={dark ? 'dark' : 'light'}><Drive dark={dark} /></ThemeProvider>;
};

createRoot(document.getElementById('drive')).render(<ThemedDrive />);
