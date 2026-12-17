import React, {useEffect, useRef} from 'react';
import {X} from 'lucide-react';
import {useBackHandler} from '../../utils/backNavigationManager';

export function PlannerDialog({title, onClose, children}: React.PropsWithChildren<{title:string;onClose:()=>void}>) {
  const ref = useRef<HTMLDialogElement>(null);
  useBackHandler(true, 310, onClose, false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} dir="rtl" onCancel={onClose}
      onClick={e=>{if(e.target===e.currentTarget)onClose()}}
      className="m-auto w-[min(94vw,34rem)] max-h-[85dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white text-slate-800 shadow-2xl backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm dark:bg-slate-900 dark:text-white">
      <div>
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-black text-sm sm:text-base">{title}</h2>
          <button type="button" aria-label="بستن" onClick={onClose} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:text-indigo-500"><X size={18}/></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
