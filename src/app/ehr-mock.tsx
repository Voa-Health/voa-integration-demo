import type { ReactNode } from "react";

/**
 * Static, fictional EHR chrome around the integration. Nothing here talks to Voa; the integration lives in
 * `ehr-page.tsx` and `src/app/api/voa/`.
 */

export const DOCTOR = { id: "demo-doctor-1", name: "Dra. Ana Souza", specialty: "Clínica médica", crm: "CRM-SP 000000" };
export const PATIENT = {
  id: "demo-patient-1",
  name: "João da Silva",
  age: "45 anos",
  sex: "Masculino",
  birth: "12/03/1980",
  insurance: "Particular",
  record: "000123",
};

const MENU = ["Agenda", "Pacientes", "Prontuário", "Prescrições", "Exames", "Financeiro"];
const ALLERGIES = ["Dipirona"];
const PROBLEMS = ["Hipertensão arterial (I10)", "Dislipidemia (E78.5)"];
const MEDICATIONS = ["Losartana 50 mg — 1x/dia", "Sinvastatina 20 mg — 1x/noite"];
const VITALS = [
  ["PA", "138/88 mmHg"],
  ["FC", "76 bpm"],
  ["Peso", "84 kg"],
  ["IMC", "27,4"],
];
const HISTORY = [
  ["14/08/2026", "Retorno — ajuste da losartana"],
  ["02/05/2026", "Consulta — check-up anual"],
  ["10/01/2026", "Consulta — dor lombar"],
];
const TABS = ["Evolução", "Anamnese", "Exame físico", "Prescrição", "Atestados"];

export function EhrShell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <nav className="sidebar">
        <div className="brand">
          <span className="logo">+</span> Clínica Exemplo
        </div>
        {MENU.map((item) => (
          <span key={item} className={item === "Prontuário" ? "menu-item active" : "menu-item"}>
            {item}
          </span>
        ))}
        <div className="sidebar-user">
          <strong>{DOCTOR.name}</strong>
          <span>
            {DOCTOR.specialty} · {DOCTOR.crm}
          </span>
        </div>
      </nav>
      <div className="workspace">{children}</div>
    </div>
  );
}

export function PatientHeader({ consultationId, onNewConsultation, disabled }: { consultationId: string | null; onNewConsultation: () => void; disabled: boolean }) {
  return (
    <header className="patient-header">
      <div className="avatar">JS</div>
      <div className="patient-main">
        <h1>
          {PATIENT.name} <span className="fictional">fictício</span>
        </h1>
        <span>
          {PATIENT.age} · {PATIENT.sex} · Nasc. {PATIENT.birth} · {PATIENT.insurance} · Prontuário nº {PATIENT.record}
        </span>
        <span className="mono" title="consultationId enviado ao plugin">
          Consulta em andamento: {consultationId ?? "…"}
        </span>
      </div>
      <div className="allergy">Alergia: {ALLERGIES.join(", ")}</div>
      <button onClick={onNewConsultation} disabled={disabled}>
        Nova consulta
      </button>
    </header>
  );
}

export function ClinicalSummary() {
  return (
    <aside className="summary">
      <section className="card">
        <h2>Sinais vitais (hoje)</h2>
        <dl>
          {VITALS.map(([label, value]) => (
            <div key={label} className="vital">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card">
        <h2>Problemas ativos</h2>
        <ul>
          {PROBLEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Medicamentos em uso</h2>
        <ul>
          {MEDICATIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Consultas anteriores</h2>
        <ul className="history">
          {HISTORY.map(([date, title]) => (
            <li key={date}>
              <span className="date">{date}</span> {title}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

export function EncounterTabs() {
  return (
    <div className="tabs">
      {TABS.map((tab) => (
        <span key={tab} className={tab === "Evolução" ? "tab active" : "tab"}>
          {tab}
        </span>
      ))}
    </div>
  );
}
