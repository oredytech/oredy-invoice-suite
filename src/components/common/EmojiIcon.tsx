import {
  Building2, School, GraduationCap, Church, Globe, Hospital, Receipt, Home, KeyRound, Send, Package, Users, FileText,
  Palette, PenLine, Wallet, RefreshCw, Wrench, BarChart3, ClipboardList, Settings, Lightbulb, Bug, HelpCircle, MessageCircle,
  BookOpen, Library, Megaphone, CalendarDays, CreditCard, AlertTriangle, Smartphone, Mail, Phone, Coins, ArrowUpRight, Check,
  type LucideIcon,
} from 'lucide-react';

/** Maps legacy emoji markers kept in config data to consistent line icons. */
const MAP: Record<string, LucideIcon> = {
  '🏢': Building2, '🏫': School, '🎓': GraduationCap, '⛪': Church, '🌍': Globe, '🌐': Globe, '🏥': Hospital,
  '🧾': Receipt, '🏠': Home, '🔑': KeyRound, '💸': Send, '📦': Package, '👥': Users, '👨‍👩‍👧': Users, '👨‍🏫': Users,
  '📄': FileText, '🎨': Palette, '📝': PenLine, '💰': Wallet, '🔄': RefreshCw, '🛠️': Wrench, '📊': BarChart3,
  '📋': ClipboardList, '⚙️': Settings, '💡': Lightbulb, '🐞': Bug, '❓': HelpCircle, '💬': MessageCircle, '📖': BookOpen,
  '📚': Library, '📢': Megaphone, '📅': CalendarDays, '💳': CreditCard, '⚠': AlertTriangle, '⚠️': AlertTriangle,
  '📱': Smartphone, '📧': Mail, '📞': Phone, '💱': Coins, '📤': ArrowUpRight, '✓': Check,
};

export function EmojiIcon({ e, className = 'h-4 w-4' }: { e: string; className?: string }) {
  const Icon = MAP[e] ?? Globe;
  return <Icon aria-hidden className={`inline-block shrink-0 align-[-0.125em] ${className}`} />;
}
