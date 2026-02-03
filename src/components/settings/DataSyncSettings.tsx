import { useState, useEffect } from 'react';
import { RefreshCw, FolderOpen, Download, Upload, FileJson, CheckCircle2, AlertCircle, Wifi, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  getLocalUserData,
  saveUserDataLocally,
  getSyncStatus,
  exportDataToJSON,
  importDataFromJSON,
  SyncData,
  ProfileData,
} from '@/lib/dataSyncManager';

export default function DataSyncSettings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [syncStatus, setSyncStatus] = useState<{
    pendingCount: number;
    lastSyncedAt: number | null;
    lastModified: number | null;
  }>({ pendingCount: 0, lastSyncedAt: null, lastModified: null });
  const [userData, setUserData] = useState<SyncData | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [exporting, setExporting] = useState(false);
  const [folderHandle, setFolderHandle] = useState<FileSystemDirectoryHandle | null>(null);

  const supportsFileSystem = 'showDirectoryPicker' in window;

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user?.id]);

  const loadData = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [status, data] = await Promise.all([
        getSyncStatus(user.id),
        getLocalUserData(user.id),
      ]);
      setSyncStatus(status);
      setUserData(data);
    } catch (error) {
      console.error('Error loading sync data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFolder = async () => {
    if (!supportsFileSystem) {
      toast.error('Votre navigateur ne supporte pas cette fonctionnalité');
      return;
    }

    try {
      const handle = await (window as any).showDirectoryPicker({
        mode: 'readwrite',
        startIn: 'documents',
      });
      setFolderHandle(handle);
      
      // Create FACELECT folder
      const facelFolder = await handle.getDirectoryHandle('FACELECT', { create: true });
      
      toast.success(`Dossier "${handle.name}/FACELECT" sélectionné`);
      
      // Auto-export current data
      await exportToFolder(facelFolder);
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        toast.error('Erreur lors de la sélection du dossier');
      }
    }
  };

  const exportToFolder = async (dirHandle?: FileSystemDirectoryHandle) => {
    if (!user?.id) return;
    
    setExporting(true);
    try {
      const data = await getLocalUserData(user.id);
      if (!data) {
        toast.error('Aucune donnée à exporter');
        return;
      }

      const jsonContent = exportDataToJSON(data);
      const fileName = `facelect-backup-${new Date().toISOString().split('T')[0]}.json`;

      if (dirHandle || folderHandle) {
        const targetDir = dirHandle || folderHandle;
        const fileHandle = await targetDir!.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(jsonContent);
        await writable.close();
        toast.success('Données exportées avec succès');
      } else {
        // Fallback: download file
        const blob = new Blob([jsonContent], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success('Fichier téléchargé');
      }

      await loadData();
    } catch (error) {
      console.error('Export error:', error);
      toast.error("Erreur lors de l'exportation");
    } finally {
      setExporting(false);
    }
  };

  const handleImportFromFile = async () => {
    if (!user?.id) return;

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const content = await file.text();
        await importDataFromJSON(user.id, content);
        toast.success('Données importées avec succès');
        await loadData();
      } catch (error) {
        toast.error("Erreur lors de l'importation");
      }
    };

    input.click();
  };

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
      {/* Status Card */}
      <Card>
        <CardHeader className="pb-3 sm:pb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <RefreshCw className="w-5 h-5 text-facelect-blue" />
                Synchronisation des données
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm mt-1">
                Gérez la synchronisation entre le cloud et votre appareil
              </CardDescription>
            </div>
            <Badge variant={isOnline ? 'default' : 'secondary'} className="flex items-center gap-1 w-fit">
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? 'En ligne' : 'Hors ligne'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 sm:space-y-6">
          {/* Sync Status Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="p-3 sm:p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-xl sm:text-2xl font-bold text-facelect-blue">{userData?.invoices?.length || 0}</p>
              <p className="text-xs sm:text-sm text-muted-foreground">Factures</p>
            </div>
            <div className="p-3 sm:p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-xl sm:text-2xl font-bold text-facelect-green">{userData?.templates?.length || 0}</p>
              <p className="text-xs sm:text-sm text-muted-foreground">Modèles</p>
            </div>
            <div className="p-3 sm:p-4 rounded-lg bg-muted/50 text-center col-span-2 sm:col-span-1">
              <div className="flex items-center justify-center gap-1">
                {syncStatus.pendingCount > 0 ? (
                  <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-facelect-green" />
                )}
                <p className="text-xl sm:text-2xl font-bold">{syncStatus.pendingCount}</p>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">En attente</p>
            </div>
          </div>

          {/* Last Sync Info */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border">
            <div className="text-sm">
              <span className="text-muted-foreground">Dernière synchronisation : </span>
              <span className="font-medium">
                {syncStatus.lastSyncedAt
                  ? new Date(syncStatus.lastSyncedAt).toLocaleString('fr-FR')
                  : 'Jamais'}
              </span>
            </div>
          </div>

          {/* Auto Sync Toggle */}
          <div className="flex items-center justify-between p-3 sm:p-4 rounded-lg border">
            <div className="space-y-0.5">
              <Label htmlFor="auto-sync" className="font-medium text-sm sm:text-base">
                Synchronisation automatique
              </Label>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Sync automatique au retour en ligne
              </p>
            </div>
            <Switch
              id="auto-sync"
              checked={autoSync}
              onCheckedChange={setAutoSync}
            />
          </div>
        </CardContent>
      </Card>

      {/* Local Folder Card */}
      <Card>
        <CardHeader className="pb-3 sm:pb-6">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <FolderOpen className="w-5 h-5 text-facelect-green" />
            Dossier de sauvegarde local
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {supportsFileSystem
              ? 'Sélectionnez un dossier pour sauvegarder automatiquement vos données en JSON'
              : 'Téléchargez vos données en format JSON'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {supportsFileSystem && (
            <div className="p-3 sm:p-4 rounded-lg border bg-gradient-to-r from-facelect-blue/10 to-facelect-green/10">
              <div className="flex items-center gap-2 mb-2">
                <FileJson className="w-4 h-4 text-facelect-blue" />
                <span className="font-medium text-sm sm:text-base">
                  {folderHandle ? `Dossier: ${folderHandle.name}/FACELECT` : 'Aucun dossier sélectionné'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Vos données (connexion, factures, modèles) seront sauvegardées automatiquement en JSON.
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            {supportsFileSystem && (
              <Button
                onClick={handleSelectFolder}
                variant="outline"
                className="flex-1 gap-2"
              >
                <FolderOpen className="w-4 h-4" />
                <span className="text-sm">Choisir le dossier</span>
              </Button>
            )}
            <Button
              onClick={() => exportToFolder()}
              disabled={exporting || !userData}
              className="flex-1 btn-facelect gap-2"
            >
              <Download className="w-4 h-4" />
              <span className="text-sm">{exporting ? 'Exportation...' : 'Exporter JSON'}</span>
            </Button>
            <Button
              onClick={handleImportFromFile}
              variant="outline"
              className="flex-1 gap-2"
            >
              <Upload className="w-4 h-4" />
              <span className="text-sm">Importer JSON</span>
            </Button>
          </div>

          {!supportsFileSystem && (
            <p className="text-xs sm:text-sm text-muted-foreground text-center p-3 rounded-lg bg-muted/50">
              💡 Pour choisir un dossier de destination, utilisez Chrome, Edge ou un navigateur
              compatible avec l'API File System Access.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
