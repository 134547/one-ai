import { useState } from 'react';
import { ImageIcon, Presentation } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import ImageStudio from '../components/ImageStudio';
import PptMaker from '../components/PptMaker';

export default function CreativePage() {
  const [tab, setTab] = useState<'image' | 'ppt'>('image');
  return (
    <div className="flex h-full flex-col gap-2 p-2 sm:p-3">
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1">
        {([['image', 'Image Generator', ImageIcon], ['ppt', 'PPT Maker', Presentation]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold', tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted')}>
            <Icon className="h-3.5 w-3.5" />{label}
          </button>
        ))}
      </div>
      {tab === 'image' ? <ImageStudio /> : <PptMaker />}
    </div>
  );
}
