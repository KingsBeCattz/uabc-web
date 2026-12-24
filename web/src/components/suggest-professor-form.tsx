"use client";

import { useMemo, useState } from "react";
import { Button, Input } from "@heroui/react";
import { ArrowRight, Check } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { play } from "cuelume";
import { academicOptions } from "@/lib/academic-offer";
import { normalizeProfessorReport, parseProfessorCourses } from "@/lib/professor-reports";

const steps = ["Nombre", "Facultad", "Materias"] as const;
const campuses = [...new Set(["Tijuana", "Mexicali", "Ensenada", ...academicOptions.map((option) => option.campus)])];

export function SuggestProfessorForm({ initialName, onClose }: { initialName: string; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const fade = { duration: reduceMotion ? 0 : 0.2 };
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [name, setName] = useState(initialName.trim());
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const [coursesText, setCoursesText] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [sent, setSent] = useState(false);
  const [ticketNumber, setTicketNumber] = useState<number | null>(null);
  const faculties = useMemo(
    () => [...new Set(academicOptions.filter((option) => option.campus === campus).map((option) => option.faculty))],
    [campus],
  );
  const report = normalizeProfessorReport({ name, campus, faculty, courses: parseProfessorCourses(coursesText) });

  function chooseCampus(next: string) {
    setCampus(next);
    setFaculty("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report || sending || step !== 2) return;
    setSending(true);
    setFeedback("");
    try {
      const response = await fetch("/api/professor-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(report),
        signal: AbortSignal.timeout(15_000),
      });
      const payload = await response.json().catch(() => null) as { notice?: string; error?: string; ticket_number?: number } | null;
      if (!response.ok) throw new Error(payload?.error ?? "No pudimos abrir el ticket.");
      play("success", { theme: "bubble", emphasis: "subtle" });
      setTicketNumber(typeof payload?.ticket_number === "number" ? payload.ticket_number : null);
      setSent(true);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "No pudimos abrir el ticket.");
      play("error", { theme: "bubble", emphasis: "subtle" });
    } finally {
      setSending(false);
    }
  }

  return <AnimatePresence mode="wait" initial={false}>
    {sent ? <motion.div
      key="success"
      className="dashboard-ranking-suggest-success"
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -8 }}
      transition={fade}
    >
      <span className="dashboard-ranking-suggest-check" aria-hidden="true"><Check size={24} strokeWidth={2} /></span>
      <h4>Enviado</h4>
      <p>{ticketNumber ? `Ticket #${ticketNumber}. El equipo lo revisa en Soporte.` : "El equipo lo revisa en Soporte."}</p>
      <button className="dashboard-ranking-suggest-cta" type="button" onClick={onClose}>Cerrar</button>
    </motion.div> : <motion.form
      key="form"
      className="review-form dashboard-ranking-suggest-form"
      onSubmit={(event) => void submit(event)}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={fade}
    >
      <div className="review-form-intro">
        <h4>Sugerir un profesor</h4>
        <p>El equipo lo revisa y lo agrega al ranking si coincide con un horario oficial.</p>
      </div>
      <ol className="review-steps" aria-label="Progreso de la sugerencia">
        {steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined} data-complete={step > index}><span>{index + 1}</span>{label}</li>)}
      </ol>
      <div className="review-step-frame">
        <AnimatePresence initial={false} mode="wait">
          {step === 0 ? <motion.div key="name" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}>
            <label className="review-form-label" htmlFor="suggest-professor-name">Nombre completo</label>
            <p className="review-form-hint">Como aparece en tus horarios.</p>
            <Input id="suggest-professor-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" spellCheck={false} placeholder="Nombre y apellidos" maxLength={80} data-cuelume-type="" />
          </motion.div> : step === 1 ? <motion.div key="faculty" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}>
            <span className="review-form-label" id="suggest-professor-campus">Facultad</span>
            <p className="review-form-hint">Campus y facultad donde da clase.</p>
            <div className="dashboard-ranking-suggest-choices" role="group" aria-labelledby="suggest-professor-campus">
              {campuses.map((option) => <button type="button" key={option} aria-pressed={campus === option} onClick={() => chooseCampus(option)}>{option}</button>)}
            </div>
            {campus ? <div className="dashboard-ranking-suggest-choices dashboard-ranking-suggest-faculties" role="listbox" aria-label={`Facultades en ${campus}`}>
              {faculties.map((option) => <button type="button" key={option} role="option" aria-selected={faculty === option} aria-pressed={faculty === option} onClick={() => setFaculty(option)}>{option}</button>)}
            </div> : null}
          </motion.div> : <motion.div key="courses" className="review-form-field review-step-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.28 }}>
            <label className="review-form-label" htmlFor="suggest-professor-courses">Materias que da</label>
            <p className="review-form-hint">Separa con coma si da más de una.</p>
            <textarea id="suggest-professor-courses" value={coursesText} onChange={(event) => setCoursesText(event.target.value)} data-cuelume-type="" placeholder="Por ejemplo: Cálculo diferencial, Álgebra lineal" maxLength={400} required />
          </motion.div>}
        </AnimatePresence>
      </div>
      <div className="review-form-bottom">
        <span aria-live="polite" role={feedback ? "alert" : "status"}>{feedback || `Paso ${step + 1} de 3`}</span>
        <div className="review-form-actions">
          {step > 0 ? <Button variant="outline" type="button" onPress={() => setStep(step === 2 ? 1 : 0)}>Volver</Button> : null}
          {step < 2 ? <Button variant="primary" type="button" isDisabled={step === 0 ? name.trim().length < 3 : !campus || !faculty} onPress={() => setStep(step === 0 ? 1 : 2)}>Continuar <ArrowRight size={16} aria-hidden="true" /></Button>
            : <Button variant="primary" type="submit" isDisabled={sending || !report}>{sending ? "Enviando" : "Enviar"}</Button>}
        </div>
      </div>
    </motion.form>}
  </AnimatePresence>;
}
