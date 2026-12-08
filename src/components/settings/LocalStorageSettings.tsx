import { EmojiIcon } from '@/components/common/EmojiIcon';
import { useState, useEffect } from 'react';
import { HardDrive, FolderOpen, Trash2, Download, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import {
  getLocalFSSettings,
  updateLocalFSSettings,
  getLocalFiles,
  exportAllFilesToDevice,
  getStorageUsage,
  clearAllLocalFiles,
  LocalFSSettings,
  LocalFileEntry,
} from '@/lib/localFileSystem';

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 o';
  const k = 1024;
  const sizes = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default function LocalStorageSettings() {
  const [settings, setSettings] = useState<LocalFSSettings>({ enabled: true, totalFiles: 0 });
  const [files, setFiles] = useState<LocalFileEntry[]>([]);
  const [storageUsage, setStorageUsage] = useState({ used: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [fsSettings, localFiles, usage] = await Promise.all([
        getLocalFSSettings(),
        getLocalFiles(),
        getStorageUsage(),
      ]);
      setSettings(fsSettings);
      setFiles(localFiles);
      setStorageUsage(usage);
    } catch (error) {
      console.error('Error loading local storage data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleEnabled = async (enabled: boolean) => {
    await updateLocalFSSettings({ enabled });
    setSettings((prev) => ({ ...prev, enabled }));
    toast.success(enabled ? 'Stockage local activé' : 'Stockage local désactivé');
  };

  const handleExportAll = async () => {
    setExporting(true);
    try {
      const success = await exportAllFilesToDevice();
      if (success) {
        toast.success('Fichiers exportés avec succès');
        await loadData(); // Refresh settings
      } else {
        toast.error('Aucun fichier à exporter');
      }
    } catch (error) {
      toast.error("Erreur lors de l'exportation");
    } finally {
      setExporting(false);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer tous les fichiers locaux ?')) {
      return;
    }
    try {
      await clearAllLocalFiles();
      await loadData();
      toast.success('Tous les fichiers locaux ont été supprimés');
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const usagePercent = storageUsage.total > 0 ? (storageUsage.used / storageUsage.total) * 100 : 0;
  const supportsFileSystemAPI = 'showDirectoryPicker' in window;

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader className="pb-3 sm:pb-6">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <Database className="w-5 h-5 text-facelect-blue" />
            Stockage local (IndexedDB)
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Stockez vos documents localement pour un accès hors ligne à 100%
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label htmlFor="local-storage-toggle" className="font-medium text-sm sm:text-base">
                Activer le stockage local
              </Label>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Les PDFs seront sauvegardés localement en plus du cloud
              </p>
            </div>
            <Switch
              id="local-storage-toggle"
              checked={settings.enabled}
              onCheckedChange={handleToggleEnabled}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-muted-foreground">Espace utilisé</span>
              <span className="font-medium">
                {formatBytes(storageUsage.used)} / {formatBytes(storageUsage.total)}
              </span>
            </div>
            <Progress value={usagePercent} className="h-2" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg bg-muted/50">
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-facelect-blue">{files.length}</p>
              <p className="text-xs sm:text-sm text-muted-foreground">Fichiers stockés</p>
            </div>
            <div className="text-center">
              <p className="text-xl sm:text-2xl font-bold text-facelect-green">
                {settings.lastExportDate
                  ? new Date(settings.lastExportDate).toLocaleDateString('fr-FR')
                  : 'Jamais'}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">Dernière exportation</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3 sm:pb-6">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <FolderOpen className="w-5 h-5 text-facelect-green" />
            Exporter vers l'appareil
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {supportsFileSystemAPI
              ? 'Choisissez un dossier sur votre appareil pour exporter tous vos documents'
              : 'Téléchargez tous vos documents sur votre appareil'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {supportsFileSystemAPI && (
            <div className="p-3 sm:p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
              <div className="flex items-center gap-2 mb-2">
                <HardDrive className="w-4 h-4 text-facelect-blue" />
                <span className="font-medium text-sm sm:text-base">API File System disponible</span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Votre navigateur supporte l'accès direct au système de fichiers. Vous pouvez
                choisir un dossier où exporter tous vos documents.
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Button
              onClick={handleExportAll}
              disabled={exporting || files.length === 0}
              className="flex-1 btn-facelect gap-2"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">{exporting ? 'Exportation...' : 'Exporter tous les fichiers'}</span>
            </Button>
            <Button
              variant="destructive"
              onClick={handleClearAll}
              disabled={files.length === 0}
              className="gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span className="text-sm">Supprimer tout</span>
            </Button>
          </div>

          {!supportsFileSystemAPI && (
            <p className="text-xs sm:text-sm text-muted-foreground text-center p-3 rounded-lg bg-muted/50">
              <EmojiIcon e="💡" /> Pour choisir un dossier de destination, utilisez Chrome, Edge ou un navigateur
              compatible avec l'API File System Access.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
