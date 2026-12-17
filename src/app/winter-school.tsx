"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { analysisGrades } from "@/lib/student-analysis";

type Grade = typeof analysisGrades[number];
type Student = { id: string; name: string; grade: string | null; school: string | null; graduated_school: string | null; status: string };
type Participant = { start_year: number; student_id: string; name: string; grade: Grade; school: string };
type Data = { seasons: { start_year: number }[]; participants: Participant[]; students: Student[] };

export function WinterSchool() {
  const [data, setData] = useState<Data | null>(null);
  const [year, setYear] = useState("");
  const [newYear, setNewYear] = useState("");
  const [studentId, setStudentId] = useState("");
  const [grade, setGrade] = useState<Grade>("미지정");
  const [school, setSchool] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/winter-school", { signal });
    if (!response.ok) throw new Error("윈터스쿨 자료를 불러오지 못했습니다.");
    return await response.json() as Data;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).then((next) => {
      setData(next);
      setYear(next.seasons[0] ? String(next.seasons[0].start_year) : "");
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "자료를 불러오지 못했습니다.");
    });
    return () => controller.abort();
  }, [load]);

  async function save(body: object, success: string) {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/winter-school", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        const result = await response.json() as { error?: { message?: string } };
        throw new Error(result.error?.message ?? "저장하지 못했습니다.");
      }
      setData(await load());
      setMessage(success);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "저장하지 못했습니다.");
      return false;
    } finally { setSaving(false); }
  }

  async function addSeason(event: FormEvent) {
    event.preventDefault();
    const value = Number(newYear);
    if (await save({ kind: "season", year: value }, `${value}년 윈터스쿨을 추가했습니다.`)) {
      setYear(String(value)); setNewYear("");
    }
  }

  async function addParticipant(event: FormEvent) {
    event.preventDefault();
    if (participants.some((item) => item.student_id === studentId) && !window.confirm("이 학생의 기존 참여 기록을 입력한 내용으로 바꿀까요?")) return;
    if (await save({ kind: "participant", year: Number(year), studentId, grade, school }, "참여 기록을 저장했습니다.")) {
      setStudentId(""); setGrade("미지정"); setSchool("");
    }
  }

  async function removeParticipant(participant: Participant) {
    if (!window.confirm(`${participant.name} 학생의 ${participant.start_year}년 윈터스쿨 참여 기록을 삭제할까요?`)) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/winter-school", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ year: participant.start_year, studentId: participant.student_id }) });
      if (!response.ok) throw new Error("참여 기록을 삭제하지 못했습니다.");
      setData(await load()); setMessage("참여 기록을 삭제했습니다.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "참여 기록을 삭제하지 못했습니다."); }
    finally { setSaving(false); }
  }

  function chooseStudent(id: string) {
    setStudentId(id);
    const student = data?.students.find((item) => item.id === id);
    const nextGrade = analysisGrades.find((item) => item === student?.grade) ?? "미지정";
    setGrade(nextGrade);
    setSchool((["재수", "삼수", "N수"].includes(nextGrade) ? student?.graduated_school : student?.school) ?? "");
  }

  const participants = data?.participants.filter((item) => String(item.start_year) === year) ?? [];
  return <section className="panel analysis-section">
    <h2>윈터스쿨 참여 기록</h2>
    <p>시즌 시작 연도로 구분합니다. 참여 당시 학년과 학교를 직접 확인해 저장하세요. 재수·삼수·N수는 졸업 학교를 입력합니다. 과거 자료는 자동으로 복원되지 않습니다.</p>
    {error && <p className="error-message" role="alert">{error}</p>}
    {message && <p className="success-message" role="status">{message}</p>}
    {!data ? error ? <button className="button button-outline" onClick={() => void load().then((next) => { setData(next); setYear(next.seasons[0] ? String(next.seasons[0].start_year) : ""); setError(""); }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "자료를 불러오지 못했습니다."))}>다시 시도</button> : <p>자료를 불러오고 있습니다.</p> : <>
      <form className="analysis-actions" onSubmit={(event) => void addSeason(event)}>
        <label className="field">시작 연도<input required type="number" min="1900" max="2100" value={newYear} onChange={(event) => setNewYear(event.target.value)} placeholder="예: 2025" /></label>
        <button className="button button-outline" disabled={saving}>시즌 추가</button>
      </form>
      {data.seasons.length > 0 && <>
        <label className="field analysis-period">시즌<select value={year} onChange={(event) => setYear(event.target.value)}>{data.seasons.map((item) => <option key={item.start_year} value={item.start_year}>{item.start_year}년 윈터스쿨</option>)}</select></label>
        <form className="analysis-form" onSubmit={(event) => void addParticipant(event)}>
          <label className="field">학생<select required value={studentId} onChange={(event) => chooseStudent(event.target.value)}><option value="">학생 선택</option>{data.students.map((student) => <option key={student.id} value={student.id}>{student.name} ({student.status === "active" ? "재원" : "퇴원"})</option>)}</select></label>
          <label className="field">참여 당시 학년<select value={grade} onChange={(event) => { const selected = analysisGrades.find((item) => item === event.target.value); if (selected) setGrade(selected); }}>{analysisGrades.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="field">참여 당시 학교 / 졸업 학교<input required maxLength={120} value={school} onChange={(event) => setSchool(event.target.value)} placeholder="모르면 미지정 입력" /></label>
          <div className="analysis-actions"><button className="button button-primary" disabled={saving || !studentId}>참여 기록 저장</button></div>
        </form>
        <p>학생 선택 시 현재 정보를 불러옵니다. 과거 참여 당시 정보가 다르면 수정해 주세요. 같은 학생을 다시 저장하면 기존 기록이 수정됩니다.</p>
        <div className="table-wrap"><table><thead><tr><th>학생</th><th>당시 학년</th><th>당시 학교</th><th>관리</th></tr></thead><tbody>{participants.map((item) => <tr key={item.student_id}><td>{item.name}</td><td>{item.grade}</td><td>{item.school}</td><td><button type="button" className="text-link" disabled={saving} onClick={() => { setStudentId(item.student_id); setGrade(item.grade); setSchool(item.school); }}>수정</button> <button type="button" className="text-link" disabled={saving} onClick={() => void removeParticipant(item)}>삭제</button></td></tr>)}</tbody></table></div>
        {!participants.length && <p>이 시즌에 입력된 참여 기록이 없습니다.</p>}
      </>}
    </>}
  </section>;
}
