import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  FileMusic,
  Flag,
  GripVertical,
  Headphones,
  History,
  Layers,
  Link2,
  ListMusic,
  ListPlus,
  LogOut,
  Mail,
  MailCheck,
  Menu,
  Mic,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings2,
  Share2,
  Square,
  SquareMenu,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { MemberShape } from '@/components/music/MemberShape';
import { INSTRUMENTS, INSTRUMENT_ORDER } from '@/lib/members';
import theme from '@/styles/index.css?raw';
const colors = Array.from(theme.matchAll(/--color-([\w-]+):\s*(#[\da-f]+);/gi), (m) => ({
  name: m[1],
  value: m[2],
}));

const interfaceIcons = {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  FileMusic,
  Flag,
  GripVertical,
  Headphones,
  History,
  Layers,
  Link2,
  ListMusic,
  ListPlus,
  LogOut,
  Mail,
  MailCheck,
  Menu,
  Mic,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings2,
  Share2,
  Square,
  SquareMenu,
  Trash2,
  Upload,
  User,
  Users,
  X,
};
export function StyleSheet() {
  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="page-title">Hello World</h1>
      <p className="mt-1 text-muted">Practice Trace style guide</p>
      <h2 className="mt-8 font-bold">Type</h2>
      <p className="text-lg">Inter · Song sections and practice notes</p>
      <p className="font-music text-3xl">𝄞 𝄢 ♩ ♪</p>
      <h2 className="mt-6 font-bold">Instrument markers</h2>
      <ul className="my-3 flex flex-wrap gap-4">
        {INSTRUMENT_ORDER.map((i) => (
          <li key={i} className="flex items-center gap-2">
            <MemberShape instrument={i} />
            {INSTRUMENTS[i].label}
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-bold">Colors</h2>
      <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {colors.map((c) => (
          <li key={c.name} className="card p-3">
            <div className="mb-2 h-6 rounded border border-line" style={{ background: c.value }} />
            {c.name}
            <small className="block text-muted">{c.value}</small>
          </li>
        ))}
      </ul>
      <h2 className="mt-6 font-bold">Interface icons</h2>
      <ul className="grid grid-cols-3 gap-3 py-3 sm:grid-cols-5">
        {Object.entries(interfaceIcons).map(([name, Icon]) => (
          <li key={name} className="flex items-center gap-2 text-xs">
            <Icon size={16} />
            {name}
          </li>
        ))}
      </ul>
      <Link className="mt-6 inline-block text-brand underline" to="/practice">
        Open practice
      </Link>
    </main>
  );
}
