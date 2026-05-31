import React, { useState } from 'react';
import { MediaProvider } from '@/contexts/MediaContext';
import Sidebar from './Sidebar';
import Toolbar from './Toolbar';
import Gallery from './Gallery';
import SettingsDialog from './SettingsDialog';

const Shell: React.FC = () => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <div className="h-screen w-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <Sidebar onOpenSettings={() => setSettingsOpen(true)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Toolbar />
        <Gallery />
      </div>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
};

const AppLayout: React.FC = () => {
  return (
    <MediaProvider>
      <Shell />
    </MediaProvider>
  );
};

export default AppLayout;
