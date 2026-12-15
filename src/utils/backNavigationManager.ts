import { useEffect, useRef } from 'react';

export interface BackHandlerEntry {
  id: string;
  priority: number;
  onBack: () => boolean;
}

type RootBackResolver = () => boolean;

class BackNavigationManager {
  private handlers: BackHandlerEntry[] = [];
  private rootResolver: RootBackResolver | null = null;
  private initialized = false;
  private exitConfirmUntil = 0;
  private onExitToastChange: ((visible: boolean) => void) | null = null;
  private exitToastTimer: number | null = null;
  private seq = 0;
  private allowingExit = false;
  private sentinelNeedsUserActivation = true;

  private ensureSentinelState(fromUserAction = false): void {
    if (typeof window === 'undefined' || this.allowingExit) return;
    try {
      const hasGuard = Boolean(window.history.state && window.history.state.__mpBackGuard);
      if (!hasGuard || (fromUserAction && (this.sentinelNeedsUserActivation || this.handlers.length > 0))) {
        window.history.pushState(
          { __mpBackGuard: true, __mpSeq: ++this.seq },
          '',
          window.location.href
        );
        this.sentinelNeedsUserActivation = !fromUserAction;
      }
    } catch {
      // Ignore restricted history API environments (e.g., some sandboxed file/data contexts)
    }
  }

  public init(options: {
    onRootBack: RootBackResolver;
    onExitToastChange?: (visible: boolean) => void;
  }): () => void {
    this.rootResolver = options.onRootBack;
    this.onExitToastChange = options.onExitToastChange || null;

    if (typeof window === 'undefined') {
      return () => {};
    }

    if (!this.initialized) {
      this.initialized = true;
      this.allowingExit = false;
      this.ensureSentinelState();
      window.addEventListener('popstate', this.handlePopState);
    }

    return () => {
      if (this.initialized) {
        window.removeEventListener('popstate', this.handlePopState);
        this.initialized = false;
      }
      if (this.exitToastTimer !== null) {
        window.clearTimeout(this.exitToastTimer);
        this.exitToastTimer = null;
      }
      this.rootResolver = null;
      this.onExitToastChange = null;
    };
  }

  public notifyNavigatedAwayFromRoot(): void {
    this.clearExitConfirm();
    this.ensureSentinelState(true);
  }

  public register(priority: number, onBack: () => boolean): () => void {
    const id = `mp-bh-${++this.seq}`;
    this.handlers.push({ id, priority, onBack });
    this.clearExitConfirm();
    this.ensureSentinelState(true);

    return () => {
      this.handlers = this.handlers.filter((h) => h.id !== id);
    };
  }

  private clearExitConfirm(): void {
    this.exitConfirmUntil = 0;
    if (this.exitToastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.exitToastTimer);
      this.exitToastTimer = null;
    }
    this.onExitToastChange?.(false);
  }

  private showExitConfirm(): void {
    const now = Date.now();
    this.exitConfirmUntil = now + 2300;
    this.onExitToastChange?.(true);
    if (this.exitToastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.exitToastTimer);
    }
    if (typeof window !== 'undefined') {
      this.exitToastTimer = window.setTimeout(() => {
        this.exitConfirmUntil = 0;
        this.onExitToastChange?.(false);
        this.exitToastTimer = null;
      }, 2350);
    }
  }

  private handlePopState = (): void => {
    if (this.allowingExit) {
      return;
    }

    // 1. Dispatch to highest-priority active overlay/modal/sub-view handler
    const sorted = [...this.handlers].sort((a, b) => b.priority - a.priority);
    for (const entry of sorted) {
      try {
        const handled = entry.onBack();
        if (handled) {
          this.clearExitConfirm();
          this.ensureSentinelState(false);
          return;
        }
      } catch {
        // Continue down the stack safely
      }
    }

    // 2. Dispatch to app-level menu history resolver
    if (this.rootResolver) {
      try {
        const navigatedBack = this.rootResolver();
        if (navigatedBack) {
          this.clearExitConfirm();
          this.ensureSentinelState(false);
          return;
        }
      } catch {
        // Fall through to root exit check
      }
    }

    // 3. At root ('home') with no open modals/sub-views: Double-Back exit guard
    const now = Date.now();
    if (this.exitConfirmUntil > now) {
      // Confirmed second Back press at root: allow Android WebView / Browser back exit
      this.clearExitConfirm();
      this.allowingExit = true;
      try {
        window.history.back();
      } catch {
        // If history cannot step back further, leave state unguarded
      }
      window.setTimeout(() => {
        this.allowingExit = false;
      }, 600);
      return;
    }

    // First Back press at root: keep user in app and show confirmation toast
    this.ensureSentinelState();
    this.showExitConfirm();
  };
}

export const backNavigationManager = new BackNavigationManager();

/**
 * Registers a hierarchical back-button handler while `active` is true.
 * Automatically unregisters on close/unmount — zero duplicate listeners or leaks.
 * Also handles Escape key when `enableEscape` is true (default true).
 */
export function useBackHandler(
  active: boolean,
  priority: number,
  onBack: () => void,
  enableEscape = true
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;

    const unregister = backNavigationManager.register(priority, () => {
      onBackRef.current();
      return true;
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (enableEscape && e.key === 'Escape') {
        e.stopPropagation();
        onBackRef.current();
      }
    };

    if (enableEscape && typeof document !== 'undefined') {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      unregister();
      if (enableEscape && typeof document !== 'undefined') {
        document.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [active, priority, enableEscape]);
}
