export {};

declare global {
  interface Window {
    __analyticsPosthog?: {
      alias: (newId: string) => void;
      capture: (eventName: string, properties?: Record<string, unknown>) => void;
      identify: (userId: string, traits?: Record<string, unknown>) => void;
      group?: (groupType: string, groupKey: string, properties?: Record<string, unknown>) => void;
      register?: (properties: Record<string, unknown>) => void;
      unregister?: (propertyName: string) => void;
      getSessionId?: () => string | null;
      getDistinctId?: () => string | null;
      isLoaded: () => boolean;
      reset: () => void;
    };
  }
}
