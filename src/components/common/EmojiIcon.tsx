import {
  Building2, School, GraduationCap, Church, Globe, Hospital, Receipt, Home, KeyRound, Send, Package, Users, FileText,
  Palette, PenLine, Wallet, RefreshCw, Wrench, BarChart3, ClipboardList, Settings, Lightbulb, Bug, HelpCircle, MessageCircle,
  BookOpen, Library, Megaphone, CalendarDays, CreditCard, AlertTriangle, Smartphone, Mail, Phone, Coins, ArrowUpRight, Check, Timer, Info,
  type LucideIcon,
} from 'lucide-react';

/** Maps legacy emoji markers kept in config data to consistent line icons. */
const MAP: Record<string, LucideIcon> = {
  '🏢': Building2, '🏫': School, '🎓': GraduationCap, '⛪': Church, '🌍': Globe, '🌐': Globe, '🏥': Hospital,
  '🧾': Receipt, '🏠': Home, '🔑': KeyRound, '💸': Send, '📦': Package, '👥': Users, '👨‍👩‍👧': Users, '👨‍🏫': Users,
  '📄': FileText, '🎨': Palette, '📝': PenLine, '💰': Wallet, '🔄': RefreshCw, '🛠️': Wrench, '📊': BarChart3,
  '📋': ClipboardList, '⚙️': Settings, '💡': Lightbulb, '🐞': Bug, '❓': HelpCircle, '💬': MessageCircle, '📖': BookOpen,
  '📚': Library, '📢': Megaphone, '📅': CalendarDays, '💳': CreditCard, '⚠': AlertTriangle, '⚠️': AlertTriangle,
  '📱': Smartphone, '📧': Mail, '📞': Phone, '💱': Coins, '📤': ArrowUpRight, '✓': Check, '⏱️': Timer, 'ℹ️': Info,
};

export function EmojiIcon({ e, className = 'h-4 w-4' }: { e: string; className?: string }) {
  const Icon = MAP[e] ?? Globe;
  return <Icon aria-hidden className={`inline-block shrink-0 align-[-0.125em] ${className}`} />;
}

/** Removes emoji pictographs from stored text (e.g. older notifications) so popups show icons only. */
export const stripEmoji = (text: string) =>
  text.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
