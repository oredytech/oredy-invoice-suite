import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, BringToFront,
  Copy, Eye, EyeOff, Grid3X3, ImagePlus, Lock, Minus, Plus, Redo2,
  RotateCcw, Shapes, Sigma, Square, Trash2, Type, Undo2, Unlock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { DocumentTemplate, Invoice, Language } from '@/types/invoice';
import { PAPER_FORMATS } from '@/types/invoice';
import {
  FREE_FIELD_OPTIONS,
  MM_TO_PX,
  createFreeElement,
  createStarterFreeElements,
  moveFreeElement,
  normalizeFreeElements,
  resizeFreeElement,
  type CompanyProfileLike,
  type FreeElementKind,
  type FreeField,
  type FreeImageSource,
  type FreeTemplateElement,
} from '@/lib/freeTemplate';
import { FreeElementContent } from './FreeTemplateCanvas';
import { freeElementStyle } from '@/lib/freeElementStyle';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 1.5;

type DragState = {
  id: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  initial: FreeTemplateElement;
  before: FreeTemplateElement[];
};

function ToolButton({ label, children, ...props }: React.ComponentProps<typeof Button> & { label: string }) {
  return <Tooltip><TooltipTrigger asChild><Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label={label} {...props}>{children}</Button></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>;
}

export default function FreeTemplateEditor({ elements, onChange, template, invoice, companyProfile, language = 'fr', onImageUpload }: {
  elements: FreeTemplateElement[];
  onChange: (elements: FreeTemplateElement[]) => void;
  template: Partial<DocumentTemplate>;
  invoice: Partial<Invoice>;
  companyProfile?: CompanyProfileLike;
  language?: Language;
  onImageUpload: (file: File) => Promise<string | null>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(() => window.innerWidth < 640 ? 0.35 : 0.55);
  const [showGrid, setShowGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const [past, setPast] = useState<FreeTemplateElement[][]>([]);
  const [future, setFuture] = useState<FreeTemplateElement[][]>([]);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const editSnapshot = useRef<FreeTemplateElement[] | null>(null);
  const selected = elements.find((element) => element.id === selectedId) || null;
  const paper = PAPER_FORMATS[template.paperFormat || 'A4'];
  const widthPx = paper.width * MM_TO_PX;
  const heightPx = paper.height * MM_TO_PX;

  useEffect(() => {
    if (selectedId && !elements.some((element) => element.id === selectedId)) setSelectedId(null);
  }, [elements, selectedId]);

  const remember = (before: FreeTemplateElement[]) => {
    if (JSON.stringify(before) === JSON.stringify(elements)) return;
    setPast((items) => [...items.slice(-39), before]);
    setFuture([]);
  };
  const commit = (next: FreeTemplateElement[]) => {
    remember(elements);
    onChange(normalizeFreeElements(next));
  };
  const updateSelected = (patch: Partial<FreeTemplateElement>) => {
    if (!selected) return;
    commit(elements.map((element) => element.id === selected.id ? normalizeFreeElements([{ ...element, ...patch }])[0] : element));
  };
  const undo = () => {
    const previous = past[past.length - 1];
    if (!previous) return;
    setPast((items) => items.slice(0, -1));
    setFuture((items) => [elements, ...items]);
    onChange(previous);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture((items) => items.slice(1));
    setPast((items) => [...items, elements]);
    onChange(next);
  };
  const add = (kind: FreeElementKind, overrides: Partial<FreeTemplateElement> = {}) => {
    const element = createFreeElement(kind, Math.max(0, ...elements.map((item) => item.zIndex)) + 1, overrides);
    commit([...elements, element]);
    setSelectedId(element.id);
  };
  const remove = () => {
    if (!selected) return;
    commit(elements.filter((element) => element.id !== selected.id));
    setSelectedId(null);
  };
  const duplicate = () => {
    if (!selected) return;
    const copy = { ...selected, id: crypto.randomUUID(), name: `${selected.name} copie`, x: selected.x + 2, y: selected.y + 2, zIndex: Math.max(...elements.map((item) => item.zIndex)) + 1, locked: false };
    commit([...elements, copy]);
    setSelectedId(copy.id);
  };
  const reorder = (direction: 'front' | 'back' | 'up' | 'down') => {
    if (!selected) return;
    const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
    const index = sorted.findIndex((element) => element.id === selected.id);
    if (direction === 'up' && index < sorted.length - 1) [sorted[index], sorted[index + 1]] = [sorted[index + 1], sorted[index]];
    if (direction === 'down' && index > 0) [sorted[index], sorted[index - 1]] = [sorted[index - 1], sorted[index]];
    if (direction === 'front') sorted.push(...sorted.splice(index, 1));
    if (direction === 'back') sorted.unshift(...sorted.splice(index, 1));
    commit(sorted.map((element, zIndex) => ({ ...element, zIndex: zIndex + 1 })));
  };
  const align = (align: 'left' | 'center' | 'right') => updateSelected({ textAlign: align });
  const alignOnPage = (position: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!selected) return;
    const patch: Partial<FreeTemplateElement> = {};
    if (position === 'left') patch.x = 0;
    if (position === 'center') patch.x = (100 - selected.width) / 2;
    if (position === 'right') patch.x = 100 - selected.width;
    if (position === 'top') patch.y = 0;
    if (position === 'middle') patch.y = (100 - selected.height) / 2;
    if (position === 'bottom') patch.y = 100 - selected.height;
    updateSelected(patch);
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>, element: FreeTemplateElement, mode: 'move' | 'resize') => {
    if (event.button !== 0) return;
    event.stopPropagation();
    setSelectedId(element.id);
    if (element.locked || inlineEditId === element.id) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: element.id, mode, startX: event.clientX, startY: event.clientY, initial: { ...element }, before: elements };
  };
  const drag = (event: ReactPointerEvent<HTMLElement>) => {
    const state = dragRef.current;
    if (!state || !pageRef.current) return;
    const dx = (event.clientX - state.startX) / zoom / widthPx * 100;
    const dy = (event.clientY - state.startY) / zoom / heightPx * 100;
    const round = (value: number) => snap ? Math.round(value) : Math.round(value * 10) / 10;
    const current = elements.find((element) => element.id === state.id);
    if (!current) return;
    const next = state.mode === 'move'
      ? moveFreeElement(state.initial, round(dx), round(dy))
      : resizeFreeElement(state.initial, round(state.initial.width + dx), round(state.initial.height + dy));
    onChange(elements.map((element) => element.id === state.id ? next : element));
  };
  const endDrag = () => {
    const state = dragRef.current;
    if (!state) return;
    dragRef.current = null;
    remember(state.before);
  };

  const uploadImage = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) return;
    setUploading(true);
    const src = await onImageUpload(file);
    setUploading(false);
    if (!src) return;
    if (selected?.kind === 'image') updateSelected({ src, imageSource: 'custom' });
    else add('image', { src, imageSource: 'custom', name: file.name.slice(0, 80) });
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const keyDown = (event: React.KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (!selected) return;
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); remove(); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') { event.preventDefault(); duplicate(); }
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (moves[event.key] && !selected.locked) {
      event.preventDefault();
      const [dx, dy] = moves[event.key];
      commit(elements.map((element) => element.id === selected.id ? moveFreeElement(element, dx, dy) : element));
    }
  };

  return (
    <TooltipProvider>
      <div className="flex flex-none flex-col gap-3 xl:min-h-0 xl:flex-1" onKeyDown={keyDown} tabIndex={-1}>
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-card p-2" aria-label="Outils de l’atelier visuel">
          <ToolButton label="Annuler" onClick={undo} disabled={!past.length}><Undo2 className="h-4 w-4" /></ToolButton>
          <ToolButton label="Rétablir" onClick={redo} disabled={!future.length}><Redo2 className="h-4 w-4" /></ToolButton>
          <span className="mx-1 h-6 w-px bg-border" />
          <ToolButton label="Ajouter un texte" onClick={() => add('text')}><Type className="h-4 w-4" /></ToolButton>
          <ToolButton label="Ajouter une image" onClick={() => imageInputRef.current?.click()} disabled={uploading}><ImagePlus className="h-4 w-4" /></ToolButton>
          <ToolButton label="Ajouter une forme" onClick={() => add('shape')}><Square className="h-4 w-4" /></ToolButton>
          <ToolButton label="Ajouter une ligne" onClick={() => add('line', { borderColor: template.primaryColor || '#10B981', borderWidth: 2 })}><Minus className="h-4 w-4" /></ToolButton>
          <ToolButton label="Ajouter le tableau des articles" onClick={() => add('items', { backgroundColor: template.secondaryColor || '#0EA5E9' })}><Shapes className="h-4 w-4" /></ToolButton>
          <Select value="" onValueChange={(field) => add('field', { field: field as FreeField, name: FREE_FIELD_OPTIONS.find((option) => option.value === field)?.label })}>
            <SelectTrigger className="h-9 w-[170px]"><Sigma className="mr-2 h-4 w-4" /><SelectValue placeholder="Champ dynamique" /></SelectTrigger>
            <SelectContent>{FREE_FIELD_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
          </Select>
          <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => uploadImage(event.target.files?.[0])} aria-label="Cliquez pour ajouter une image" />
          <span className="mx-1 h-6 w-px bg-border" />
          <ToolButton label="Dupliquer" onClick={duplicate} disabled={!selected}><Copy className="h-4 w-4" /></ToolButton>
          <ToolButton label="Supprimer" onClick={remove} disabled={!selected}><Trash2 className="h-4 w-4" /></ToolButton>
          <div className="ml-auto flex items-center gap-1">
            <ToolButton label={showGrid ? 'Masquer la grille' : 'Afficher la grille'} onClick={() => setShowGrid(!showGrid)}><Grid3X3 className="h-4 w-4" /></ToolButton>
            <Button type="button" variant={snap ? 'secondary' : 'outline'} size="sm" className="h-9 px-2 text-xs" onClick={() => setSnap(!snap)}>Magnétisme</Button>
            <ToolButton label="Zoom arrière" onClick={() => setZoom(Math.max(MIN_ZOOM, zoom - 0.1))}><Minus className="h-4 w-4" /></ToolButton>
            <span className="w-12 text-center text-xs text-muted-foreground">{Math.round(zoom * 100)} %</span>
            <ToolButton label="Zoom avant" onClick={() => setZoom(Math.min(MAX_ZOOM, zoom + 0.1))}><Plus className="h-4 w-4" /></ToolButton>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-3 xl:grid-cols-[minmax(0,1fr)_290px]">
          <div className="min-h-[430px] overflow-auto rounded-xl border bg-muted/60 p-4" onPointerDown={() => setSelectedId(null)}>
            <div className="mx-auto" style={{ width: widthPx * zoom, height: heightPx * zoom }}>
              <div
                ref={pageRef}
                className="relative origin-top-left overflow-hidden shadow-xl"
                style={{ width: widthPx, height: heightPx, transform: `scale(${zoom})`, backgroundColor: template.canvasBackground || '#ffffff', fontFamily: `'${template.fontFamily || 'Inter'}', sans-serif` }}
                data-free-editor-page
              >
                {showGrid && <svg className="pointer-events-none absolute inset-0 z-[900] h-full w-full opacity-40" aria-hidden="true"><defs><pattern id="free-grid" width="5%" height="5%" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="hsl(var(--border))" strokeWidth="1" /></pattern></defs><rect width="100%" height="100%" fill="url(#free-grid)" /></svg>}
                {elements.filter((element) => element.visible).map((element) => (
                  <div
                    key={element.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${element.name}, déplacer ou redimensionner`}
                    onClick={(event) => { event.stopPropagation(); setSelectedId(element.id); }}
                    onDoubleClick={(event) => { event.stopPropagation(); if (element.kind === 'text') { editSnapshot.current = elements; setInlineEditId(element.id); } }}
                    onPointerDown={(event) => startDrag(event, element, 'move')}
                    onPointerMove={drag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`group touch-none select-none ${selectedId === element.id ? 'outline outline-2 outline-primary' : 'hover:outline hover:outline-1 hover:outline-primary/50'} ${element.locked ? 'cursor-not-allowed' : 'cursor-move'}`}
                    style={freeElementStyle(element)}
                  >
                    {inlineEditId === element.id ? (
                      <textarea
                        autoFocus
                        value={element.content}
                        onChange={(event) => onChange(elements.map((item) => item.id === element.id ? { ...item, content: event.target.value } : item))}
                        onBlur={() => { setInlineEditId(null); if (editSnapshot.current) remember(editSnapshot.current); editSnapshot.current = null; }}
                        onPointerDown={(event) => event.stopPropagation()}
                        className="h-full w-full resize-none bg-background/80 p-1 outline-none"
                        style={{ fontSize: 'inherit', fontWeight: 'inherit', textAlign: 'inherit', color: 'inherit' }}
                      />
                    ) : <FreeElementContent element={element} invoice={invoice} template={template} profile={companyProfile} language={language} />}
                    {selectedId === element.id && !element.locked && <button
                      type="button"
                      aria-label={`Redimensionner ${element.name}`}
                      onPointerDown={(event) => startDrag(event, element, 'resize')}
                      onPointerMove={drag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      className="absolute -bottom-2 -right-2 z-[1001] h-5 w-5 cursor-nwse-resize rounded-sm border-2 border-background bg-primary shadow-sm"
                    />}
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Glissez pour déplacer · utilisez la poignée pour redimensionner · double-cliquez sur un texte pour l’écrire</p>
          </div>

          <aside className="max-h-[65vh] space-y-3 overflow-auto rounded-xl border bg-card p-3 xl:max-h-none">
            {!selected ? (
              <div className="space-y-3">
                <h3 className="font-semibold">Atelier visuel</h3>
                <p className="text-sm text-muted-foreground">Ajoutez un texte, une image, une forme ou une information dynamique, puis placez-le librement sur la page.</p>
                <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Les champs dynamiques sont remplacés par les vraies informations de chaque facture. Le tableau crée automatiquement des pages supplémentaires si nécessaire.</div>
                <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => { if (window.confirm('Remplacer tous les éléments par la mise en page de départ ?')) commit(createStarterFreeElements(template)); }}><RotateCcw className="mr-2 h-4 w-4" />Réinitialiser la mise en page</Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2"><h3 className="truncate font-semibold">{selected.name}</h3><div className="flex"><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={selected.locked ? 'Déverrouiller' : 'Verrouiller'} onClick={() => updateSelected({ locked: !selected.locked })}>{selected.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}</Button><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Masquer l’élément" onClick={() => { updateSelected({ visible: false }); setSelectedId(null); }}><EyeOff className="h-4 w-4" /></Button></div></div>
                <div className="space-y-1"><Label>Nom du bloc</Label><Input value={selected.name} onChange={(event) => updateSelected({ name: event.target.value })} /></div>
                {selected.kind === 'text' && <div className="space-y-1"><Label>Contenu</Label><Textarea value={selected.content} onChange={(event) => updateSelected({ content: event.target.value })} rows={3} /></div>}
                {selected.kind === 'field' && <div className="space-y-1"><Label>Information dynamique</Label><Select value={selected.field} onValueChange={(field) => updateSelected({ field: field as FreeField })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{FREE_FIELD_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></div>}
                {selected.kind === 'image' && <div className="space-y-2"><Label>Image</Label><Select value={selected.imageSource} onValueChange={(source) => updateSelected({ imageSource: source as FreeImageSource })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="custom">Image importée</SelectItem><SelectItem value="logo">Logo du modèle</SelectItem><SelectItem value="signature">Signature du modèle</SelectItem><SelectItem value="stamp">Cachet du modèle</SelectItem></SelectContent></Select>{selected.imageSource === 'custom' && <Button type="button" variant="outline" className="w-full" disabled={uploading} onClick={() => imageInputRef.current?.click()}><ImagePlus className="mr-2 h-4 w-4" />Cliquez pour ajouter une image</Button>}<Select value={selected.objectFit} onValueChange={(objectFit) => updateSelected({ objectFit: objectFit as 'contain' | 'cover' })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="contain">Image entière</SelectItem><SelectItem value="cover">Remplir le cadre</SelectItem></SelectContent></Select></div>}
                {!['shape', 'line', 'image'].includes(selected.kind) && <div className="space-y-2"><div className="flex gap-1"><Button type="button" variant={selected.textAlign === 'left' ? 'secondary' : 'outline'} size="icon" onClick={() => align('left')} aria-label="Aligner le texte à gauche"><AlignLeft className="h-4 w-4" /></Button><Button type="button" variant={selected.textAlign === 'center' ? 'secondary' : 'outline'} size="icon" onClick={() => align('center')} aria-label="Centrer le texte"><AlignCenter className="h-4 w-4" /></Button><Button type="button" variant={selected.textAlign === 'right' ? 'secondary' : 'outline'} size="icon" onClick={() => align('right')} aria-label="Aligner le texte à droite"><AlignRight className="h-4 w-4" /></Button></div><div className="grid grid-cols-2 gap-2"><div><Label>Taille du texte</Label><Input type="number" min={6} max={120} value={selected.fontSize} onChange={(event) => updateSelected({ fontSize: Number(event.target.value) })} /></div><div><Label>Graisse</Label><Select value={String(selected.fontWeight)} onValueChange={(fontWeight) => updateSelected({ fontWeight: Number(fontWeight) })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="400">Normal</SelectItem><SelectItem value="600">Semi-gras</SelectItem><SelectItem value="700">Gras</SelectItem><SelectItem value="900">Très gras</SelectItem></SelectContent></Select></div></div></div>}
                <div className="grid grid-cols-2 gap-2"><div><Label>X (%)</Label><Input type="number" value={Math.round(selected.x * 10) / 10} onChange={(event) => updateSelected({ x: Number(event.target.value) })} /></div><div><Label>Y (%)</Label><Input type="number" value={Math.round(selected.y * 10) / 10} onChange={(event) => updateSelected({ y: Number(event.target.value) })} /></div><div><Label>Largeur (%)</Label><Input type="number" min={2} max={100} value={Math.round(selected.width * 10) / 10} onChange={(event) => updateSelected({ width: Number(event.target.value) })} /></div><div><Label>Hauteur (%)</Label><Input type="number" min={0.35} max={100} value={Math.round(selected.height * 10) / 10} onChange={(event) => updateSelected({ height: Number(event.target.value) })} /></div></div>
                <div className="grid grid-cols-2 gap-2"><div><Label>Couleur</Label><Input type="color" className="h-10 p-1" value={selected.color.startsWith('#') ? selected.color : '#1f2937'} onChange={(event) => updateSelected({ color: event.target.value })} /></div><div><Label>Fond</Label><Input type="color" className="h-10 p-1" value={selected.backgroundColor.startsWith('#') ? selected.backgroundColor : '#ffffff'} onChange={(event) => updateSelected({ backgroundColor: event.target.value })} /></div><div><Label>Contour</Label><Input type="color" className="h-10 p-1" value={selected.borderColor.startsWith('#') ? selected.borderColor : '#1f2937'} onChange={(event) => updateSelected({ borderColor: event.target.value })} /></div><div><Label>Épaisseur</Label><Input type="number" min={0} max={20} value={selected.borderWidth} onChange={(event) => updateSelected({ borderWidth: Number(event.target.value) })} /></div></div>
                <div><Label>Rotation : {selected.rotation}°</Label><Slider value={[selected.rotation]} min={-180} max={180} step={1} onValueChange={([rotation]) => updateSelected({ rotation })} /></div>
                <div><Label>Opacité : {selected.opacity} %</Label><Slider value={[selected.opacity]} min={1} max={100} step={1} onValueChange={([opacity]) => updateSelected({ opacity })} /></div>
                <div><Label>Coins arrondis</Label><Input type="number" min={0} max={100} value={selected.borderRadius} onChange={(event) => updateSelected({ borderRadius: Number(event.target.value) })} /></div>
                <div className="flex flex-wrap gap-1 border-t pt-3"><ToolButton label="Premier plan" onClick={() => reorder('front')}><BringToFront className="h-4 w-4" /></ToolButton><ToolButton label="Monter d’un calque" onClick={() => reorder('up')}><ArrowUp className="h-4 w-4" /></ToolButton><ToolButton label="Descendre d’un calque" onClick={() => reorder('down')}><ArrowDown className="h-4 w-4" /></ToolButton><ToolButton label="Verrouiller ou déverrouiller" onClick={() => updateSelected({ locked: !selected.locked })}>{selected.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</ToolButton></div>
                <Select value="" onValueChange={alignOnPage}><SelectTrigger><SelectValue placeholder="Aligner sur la page" /></SelectTrigger><SelectContent><SelectItem value="left">À gauche</SelectItem><SelectItem value="center">Centré horizontalement</SelectItem><SelectItem value="right">À droite</SelectItem><SelectItem value="top">En haut</SelectItem><SelectItem value="middle">Centré verticalement</SelectItem><SelectItem value="bottom">En bas</SelectItem></SelectContent></Select>
              </div>
            )}
            <div className="space-y-1 border-t pt-3"><Label>Calques ({elements.length})</Label><div className="max-h-44 space-y-1 overflow-auto">{[...elements].sort((a, b) => b.zIndex - a.zIndex).map((element) => <div key={element.id} className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${selectedId === element.id ? 'border-primary bg-primary/5' : ''}`}><button type="button" className="min-w-0 flex-1 truncate text-left" onClick={() => { setSelectedId(element.id); if (!element.visible) commit(elements.map((item) => item.id === element.id ? { ...item, visible: true } : item)); }}>{element.name}</button><button type="button" aria-label={element.visible ? `Masquer ${element.name}` : `Afficher ${element.name}`} onClick={() => commit(elements.map((item) => item.id === element.id ? { ...item, visible: !item.visible } : item))}>{element.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}</button></div>)}</div></div>
          </aside>
        </div>
      </div>
    </TooltipProvider>
  );
}
