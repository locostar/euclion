"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

type Count = { label: string; count: number };
type SchoolCount = { grade: string; school: string; count: number };
type Pathway = SchoolCount & { university: string };
type Breakdown = { grades: Count[]; schools: Count[]; repeatSchools: SchoolCount[]; universities: Count[]; pathways: Pathway[] };
type Winter = Breakdown & { year: number; total: number };
type Analysis = { current: Breakdown; years: number[]; winter: Winter | null };

function exampleAnalysis(year: number): Analysis {
  const current: Breakdown = {
    grades: [{ label: "고2", count: 12 }, { label: "재수", count: 8 }, { label: "삼수", count: 5 }, { label: "N수", count: 3 }],
    schools: [{ label: "예시고", count: 13 }, { label: "가상고", count: 9 }, { label: "미래고", count: 6 }],
    repeatSchools: [{ grade: "재수", school: "예시고", count: 5 }, { grade: "재수", school: "가상고", count: 3 }, { grade: "삼수", school: "미래고", count: 5 }, { grade: "N수", school: "예시고", count: 3 }],
    universities: [{ label: "가상대학교", count: 3 }, { label: "예시대학교", count: 2 }],
    pathways: [{ grade: "재수", school: "예시고", university: "가상대학교", count: 2 }, { grade: "삼수", school: "미래고", university: "예시대학교", count: 1 }],
  };
  return { current, years: [year], winter: { year, total: 28, ...current } };
}

function CountList({ title, rows, empty }: { title: string; rows: Count[]; empty: string }) {
  return <div className={styles.analysisGroup}><h4>{title}</h4>{rows.length
    ? <ul>{rows.map((row) => <li key={row.label}><span>{row.label}</span><strong>{row.count.toLocaleString("ko-KR")}명</strong></li>)}</ul>
    : <p>{empty}</p>}</div>;
}

function RepeatList({ rows }: { rows: SchoolCount[] }) {
  return <div className={styles.analysisGroup}><h4>재수·삼수·N수 졸업 학교</h4>{rows.length
    ? <ul>{rows.map((row) => <li key={JSON.stringify([row.grade, row.school])}><span>{row.grade} · {row.school}</span><strong>{row.count.toLocaleString("ko-KR")}명</strong></li>)}</ul>
    : <p>기록된 자료가 없어요.</p>}</div>;
}

function PathwayList({ rows }: { rows: Pathway[] }) {
  return <div className={styles.analysisGroup}><h4>재수·삼수·N수 학교별 진학 기록</h4>{rows.length
    ? <ul>{rows.map((row) => <li key={JSON.stringify([row.grade, row.school, row.university])}><span>{row.grade} · {row.school} → {row.university}</span><strong>{row.count.toLocaleString("ko-KR")}명</strong></li>)}</ul>
    : <p>연결된 진학 기록이 없어요.</p>}</div>;
}

export function OwnerAnalysis({ refresh, currentYear }: { refresh: number; currentYear: number }) {
  const [mode, setMode] = useState<"actual" | "example">("actual");
  const [year, setYear] = useState("");
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/owner-analysis${year ? `?year=${encodeURIComponent(year)}` : ""}`, { signal: controller.signal });
        if (!response.ok) {
          const result = await response.json() as { error?: { message?: string } };
          throw new Error(result.error?.message ?? "분석 자료를 불러오지 못했습니다.");
        }
        const result = await response.json() as Analysis;
        if (!controller.signal.aborted) { setData(result); setError(""); }
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "분석 자료를 불러오지 못했습니다.");
      }
    })();
    return () => controller.abort();
  }, [year, refresh, retry]);

  const shown = mode === "example" ? exampleAnalysis(currentYear - 1) : data;
  const grades = shown?.current.grades ?? [];
  const leaders = grades.filter((row) => row.label !== "미지정");
  const top = leaders[0]?.count;
  return <section className={styles.analysis} aria-labelledby="owner-analysis">
    <p className={styles.eyebrow}>STUDENT INSIGHTS</p>
    <h2 id="owner-analysis">학생·진학 분석</h2>
    <p className={styles.note}>재원 학생과 직접 입력한 참여·진학 기록을 분석합니다.</p>
    <div className={styles.modeButtons} aria-label="분석 자료 선택">
      <button type="button" aria-pressed={mode === "actual"} onClick={() => setMode("actual")}>실제 자료</button>
      <button type="button" aria-pressed={mode === "example"} onClick={() => setMode("example")}>가상 예시 보기</button>
    </div>
    {mode === "example" && <p className={styles.exampleNotice} role="status">가상 예시입니다. 실제 학원 자료가 아니며 데이터베이스에 저장되지 않습니다.</p>}
    {mode === "actual" && error ? <div className={styles.message} role="alert"><p>{error}</p><button type="button" onClick={() => { setError(""); setData(null); setRetry((value) => value + 1); }}>다시 시도하기</button></div>
      : !shown ? <p className={styles.note} role="status">분석 자료를 불러오고 있어요.</p> : <>
        <div className={styles.analysisPanel}>
          <h3>현재 재원 학생</h3>
          <p className={styles.note}>{top === undefined ? "학년이 입력된 재원 학생이 없어요." : `가장 많은 학년: ${leaders.filter((row) => row.count === top).map((row) => row.label).join(" · ")} (${top.toLocaleString("ko-KR")}명)`}</p>
          <CountList title="학년별 인원" rows={shown.current.grades} empty="재원 학생이 없어요." />
          <CountList title="학교별 인원" rows={shown.current.schools} empty="재원 학생이 없어요." />
          <RepeatList rows={shown.current.repeatSchools} />
          <p className={styles.note}>재수·삼수·N수는 졸업 학교를, 나머지는 현재 학교를 기준으로 합니다. 정보가 없으면 미지정으로 표시합니다.</p>
        </div>
        <div className={styles.analysisPanel}>
          <h3>윈터스쿨 분석</h3>
          {shown.years.length > 0 && <label className={styles.yearLabel}>시즌 선택
            <select value={shown.winter?.year ?? ""} onChange={(event) => { setData(null); setError(""); setYear(event.target.value); }} disabled={mode === "example"}>
              {shown.years.map((item) => <option key={item} value={item}>{item}년 윈터스쿨</option>)}
            </select>
          </label>}
          {shown.winter ? <>
            <p className={styles.winterTotal}>기록된 참여자 <strong>{shown.winter.total.toLocaleString("ko-KR")}명</strong></p>
            <CountList title="참여 당시 학년" rows={shown.winter.grades} empty="입력된 참여 기록이 없어요." />
            <CountList title="참여 당시 학교" rows={shown.winter.schools} empty="입력된 참여 기록이 없어요." />
            <RepeatList rows={shown.winter.repeatSchools} />
            <CountList title="참여자의 기록된 진학 대학" rows={shown.winter.universities} empty="연결된 진학 기록이 없어요." />
            <PathwayList rows={shown.winter.pathways} />
            <p className={styles.note}>PC 학생·진학 분석에서 참여 당시 정보를 입력한 학생만 집계합니다. 진학은 같은 학생에게 기록된 시즌 시작 연도 이후의 ‘진학’ 결과이며, 실제 프로그램의 성과를 증명하는 수치는 아닙니다.</p>
          </> : <p className={styles.note}>저장된 시즌이 없어요. PC의 학생·진학 분석에서 시즌과 참여자를 입력해 주세요.</p>}
        </div>
        <div className={styles.analysisPanel}>
          <h3>전체 진학 기록</h3>
          <CountList title="기록된 진학 대학" rows={shown.current.universities} empty="‘진학’으로 입력된 기록이 없어요." />
          <PathwayList rows={shown.current.pathways} />
          <p className={styles.note}>전체 연도의 수기 진학 기록입니다. 대학별 중복 학생은 한 번씩 세지만, 한 학생이 여러 대학에 기록되어 있으면 대학별 합계는 실제 학생 수와 다를 수 있습니다.</p>
        </div>
      </>}
  </section>;
}
