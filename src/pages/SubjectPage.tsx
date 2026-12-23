import { NavLink, Navigate, useParams } from "react-router-dom";
import { SUBJECTS } from "../lib/subjects";
import type { SubjectId } from "../lib/types";
import Flashcards from "../components/Flashcards";
import Quizzes from "../components/Quizzes";
import Exams from "../components/Exams";
import Weak from "../components/Weak";
import Plan from "../components/Plan";
import CalcTab from "../components/CalcTab";

const TABS = [["cards", "Flashcards"], ["quiz", "Section quizzes"], ["exams", "Practice exams"], ["calc", "Calculator"], ["weak", "Weak spots"], ["plan", "Study plan"]] as const;

export default function SubjectPage() {
  const { subject, tab } = useParams();
  if (!subject || !(subject in SUBJECTS)) return <Navigate to="/" replace />;
  if (!tab) return <Navigate to={`/${subject}/cards`} replace />;
  const sub = SUBJECTS[subject as SubjectId];
  return (
    <>
      <h1>{sub.name}</h1>
      <nav className="tabs" aria-label="Section">
        {TABS.filter(([t]) => t !== "calc" || sub.calc).map(([t, label]) => <NavLink key={t} to={`/${sub.id}/${t}`} className="tab">{label}</NavLink>)}
      </nav>
      {tab === "cards" && <Flashcards sub={sub} />}
      {tab === "quiz" && <Quizzes sub={sub} />}
      {tab === "exams" && <Exams sub={sub} />}
      {tab === "calc" && sub.calc && <CalcTab sub={sub} />}
      {tab === "weak" && <Weak sub={sub} />}
      {tab === "plan" && <Plan sub={sub} />}
    </>
  );
}
