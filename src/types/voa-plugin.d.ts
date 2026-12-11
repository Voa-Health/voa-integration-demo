/** The part of `window.VoaPlugin` this demo uses. Full reference: https://docs.voa.health (Plugin). */
interface VoaPluginMessage {
  eventName: string;
  eventData?: Record<string, unknown>;
}

interface VoaPluginInstance {
  init(auth: { ticket: string }): void;
  authorize(params: { ticket: string }): Promise<void>;
  mount(params: {
    doctorId: string;
    patientId: string;
    consultationId: string;
    options?: { enableFillEhr?: boolean; openMinimized?: boolean };
  }): Promise<void>;
  unmount(): void;
  addMessageListener(handler: (message: VoaPluginMessage) => void): void;
  removeMessageListener(handler: (message: VoaPluginMessage) => void): void;
}

interface Window {
  VoaPlugin?: { instance: VoaPluginInstance };
}
