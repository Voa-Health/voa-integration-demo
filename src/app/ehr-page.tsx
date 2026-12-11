"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { VOA_PLUGIN_URL } from "@/lib/plugin";
import { ClinicalSummary, EhrShell, EncounterTabs, PATIENT, PatientHeader } from "./ehr-mock";

/** In a real EHR these are the ids of the patient and the consultation (synthetic here). */
const CONSULTATION_KEY = "demo-consultation-id";
const PUBLIC_REPO = "https://github.com/Voa-Health/voa-integration-demo";

/** One consultation per browser, kept across reloads, so reopening the Voa returns to the same encounter. */
const consultationListeners = new Set<() => void>();

function subscribeConsultation(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => event.key === CONSULTATION_KEY && listener();
  consultationListeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    consultationListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function startConsultation(): string {
  const id = `demo-consultation-${crypto.randomUUID()}`;
  localStorage.setItem(CONSULTATION_KEY, id);
  consultationListeners.forEach((listener) => listener());
  return id;
}

function currentConsultation(): string {
  return localStorage.getItem(CONSULTATION_KEY) ?? startConsultation();
}

let pluginScript: Promise<VoaPluginInstance> | null = null;

/** Loads `plugin.js` once; it exposes `window.VoaPlugin.instance`. */
function loadPlugin(): Promise<VoaPluginInstance> {
  pluginScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = VOA_PLUGIN_URL;
    script.type = "module";
    script.onload = () => (window.VoaPlugin ? resolve(window.VoaPlugin.instance) : reject(new Error("VoaPlugin não carregou")));
    script.onerror = () => {
      pluginScript = null;
      reject(new Error("Não foi possível carregar o plugin da Voa"));
    };
    document.head.appendChild(script);
  });
  return pluginScript;
}

interface TicketResponse {
  ticket: string;
  authorized: boolean;
  doctorId: string;
}

/** Asks the EHR's server for a fresh single-use ticket. The partner secret never leaves the server. */
async function requestTicket(): Promise<TicketResponse> {
  const response = await fetch("/api/voa/ticket", { method: "POST" });
  const body = (await response.json().catch(() => ({}))) as Partial<TicketResponse> & { error?: string };
  if (!response.ok || !body.ticket || !body.doctorId) {
    throw new Error(
      body.error ? `Não foi possível obter o ticket da Voa (${body.error}).` : "Não foi possível obter o ticket da Voa.",
    );
  }
  return { ticket: body.ticket, authorized: Boolean(body.authorized), doctorId: body.doctorId };
}

type Connection = "checking" | "connected" | "disconnected" | "unknown";

/** Asks the EHR's server whether this doctor already linked a Voa account; `unknown` when the Voa could not say. */
async function fetchConnection(): Promise<Connection> {
  const response = await fetch("/api/voa/status", { cache: "no-store" }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as { connected?: boolean } | null;
  if (!response?.ok || typeof body?.connected !== "boolean") return "unknown";
  return body.connected ? "connected" : "disconnected";
}

const CONNECTION_LABEL: Record<Connection, string> = {
  checking: "Verificando conexão com a Voa…",
  connected: "Conectado à Voa",
  disconnected: "Não conectado à Voa",
  unknown: "Status da Voa indisponível",
};

function ConnectionStatus({ connection }: { connection: Connection }) {
  return (
    <span className={`connection ${connection}`} role="status">
      <span className="dot" aria-hidden /> {CONNECTION_LABEL[connection]}
    </span>
  );
}

function authorizeFailureText(reason: unknown): string {
  switch (reason) {
    case "popup_closed":
      return "A janela da Voa foi fechada antes de concluir a conexão.";
    case "popup_blocked":
      return "O navegador bloqueou o popup da Voa. Permita popups para este site e tente novamente.";
    case "ticket_expired":
      return "O ticket expirou ou já foi usado. Tente novamente.";
    case "no_eligible_organization":
      return "Sua conta não pertence a nenhuma organização aceita por este prontuário.";
    default:
      return "Não foi possível conectar à Voa. Tente novamente mais tarde.";
  }
}

export type Notice = { kind: "ok" | "error"; text: string };

export function EhrPage() {
  const consultationId = useSyncExternalStore(subscribeConsultation, currentConsultation, () => null);
  const [evolution, setEvolution] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [connection, setConnection] = useState<Connection>("checking");
  const plugin = useRef<VoaPluginInstance | null>(null);
  const openRef = useRef(false);

  const refreshConnection = useCallback(async () => {
    setConnection(await fetchConnection());
  }, []);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const onMessage = useCallback((message: VoaPluginMessage) => {
    switch (message.eventName) {
      case "voa.plugin.ehr.fill":
        setEvolution(String(message.eventData?.document ?? ""));
        setNotice({ kind: "ok", text: "Evolução preenchida pela Voa." });
        break;
      case "voa.plugin.closed":
        setOpen(false);
        break;
      case "voa.plugin.authorize.succeeded":
        setConnection("connected");
        setNotice({
          kind: "ok",
          text: openRef.current ? "Conta Voa conectada." : "Conta Voa conectada. Clique em Abrir para iniciar.",
        });
        break;
      case "voa.plugin.authorize.failed":
        setNotice({ kind: "error", text: authorizeFailureText(message.eventData?.reason) });
        break;
      case "voa.plugin.error.auth":
        setNotice({ kind: "error", text: "A sessão da Voa expirou ou foi revogada. Feche e abra a Voa novamente." });
        void refreshConnection();
        break;
    }
  }, [refreshConnection]);

  const ensurePlugin = useCallback(async (): Promise<VoaPluginInstance> => {
    const instance = await loadPlugin();
    if (plugin.current !== instance) {
      instance.addMessageListener(onMessage);
      plugin.current = instance;
    }
    return instance;
  }, [onMessage]);

  useEffect(() => {
    void ensurePlugin().catch(() => {});
  }, [ensurePlugin]);

  useEffect(() => {
    let active = true;
    void fetchConnection().then((status) => active && setConnection(status));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => () => plugin.current?.removeMessageListener(onMessage), [onMessage]);

  /** Optional pre-link step: opens only the Voa popup, without mounting the plugin UI. */
  async function connectVoa() {
    setBusy(true);
    setNotice(null);
    try {
      const [instance, { ticket, authorized }] = await Promise.all([ensurePlugin(), requestTicket()]);
      setConnection(authorized ? "connected" : "disconnected");
      await instance.authorize({ ticket });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  }

  /** Opens the plugin with a fresh single-use ticket. If the doctor is not linked yet, the plugin asks once. */
  async function openVoa() {
    if (!consultationId) return;
    setBusy(true);
    setNotice(null);
    try {
      const [instance, { ticket, authorized, doctorId }] = await Promise.all([ensurePlugin(), requestTicket()]);
      setConnection(authorized ? "connected" : "disconnected");
      instance.init({ ticket });
      await instance.mount({
        doctorId,
        patientId: PATIENT.id,
        consultationId,
        options: { enableFillEhr: true },
      });
      setOpen(true);
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      setBusy(false);
    }
  }

  function closeVoa() {
    plugin.current?.unmount();
    setOpen(false);
    void refreshConnection();
  }

  function newConsultation() {
    closeVoa();
    startConsultation();
    setEvolution("");
  }

  return (
    <EhrShell>
      <aside className="demo-banner">
        Prontuário fictício que demonstra a integração com o plugin da Voa por ticket do parceiro. Os dados do paciente
        são inventados, mas a consulta é criada de verdade na organização que você escolher. Para testar com as
        credenciais do seu parceiro, clone o <a href={PUBLIC_REPO}>repositório</a> e rode localmente.
      </aside>

      {notice && <p className={`notice ${notice.kind}`}>{notice.text}</p>}

      <PatientHeader consultationId={consultationId} onNewConsultation={newConsultation} disabled={busy} />

      <main className="content">
        <section className="card encounter">
          <EncounterTabs />
          <div className="card-header">
            <div className="title">
              <h2>Evolução</h2>
              <ConnectionStatus connection={connection} />
            </div>
            <div className="actions">
              {!open && (
                <>
                  {connection !== "connected" && (
                    <button onClick={connectVoa} disabled={busy}>
                      Conectar
                    </button>
                  )}
                  <button className="primary" onClick={openVoa} disabled={busy || !consultationId}>
                    {connection === "connected" ? "Abrir" : "Conectar e abrir"}
                  </button>
                </>
              )}
              {open && (
                <button onClick={closeVoa} disabled={busy}>
                  Fechar Voa
                </button>
              )}
            </div>
          </div>
          {!open && connection !== "connected" && (
            <p className="hint">
              Use <strong>Conectar</strong> para só vincular sua conta Voa, ou <strong>Conectar e abrir</strong> para
              vincular e já abrir a Voa.
            </p>
          )}
          <textarea
            value={evolution}
            onChange={(event) => setEvolution(event.target.value)}
            placeholder="Escreva a evolução ou use “Preencher prontuário” na Voa."
          />
          <div className="footer-actions">
            <button disabled>Salvar evolução</button>
            <button disabled>Finalizar atendimento</button>
          </div>
        </section>

        <ClinicalSummary />
      </main>
    </EhrShell>
  );
}
