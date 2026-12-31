// MainActivity.kt's bridge, only there on Android
type AndroidBridge = {
  // lets Bonjour through Wi-Fi and asks for the local network permission
  setSyncing(syncing: boolean): void;
  copyImage(path: string): void;
  saveToGallery(path: string): boolean;
  openBooru?(url: string): void;
};

export const androidBridge = () => (window as { BocchiAndroid?: AndroidBridge }).BocchiAndroid;
