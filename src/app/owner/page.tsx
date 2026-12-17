"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Armchair, LogOut, RefreshCw, UsersRound, UserRoundCheck, WalletCards } from "lucide-react";
import { AuthGate } from "../auth-gate";
import { authClient } from "@/lib/auth-client";
import { OwnerAnalysis } from "./analysis";
import styles from "./page.module.css";

type Summary = {
  period: string;
  updatedAt: number;
  students: number;
  totalSeats: number;
  emptySeats: number;
  demoSeats: number;
  present: number;
  billed: number;
  unpaid: number;
  received: number;
};

const number = (value: number) => value.toLocaleString("ko-KR");

export default function OwnerPage() {
  return <AuthGate>{(academy, user) => academy.role === "owner"
    ? <OwnerDashboard key={`${academy.id}:${user.email}`} academyName={academy.name} userName={user.name} />
    : <main className={styles.page}><div className={styles.denied}><h1>원장 전용 화면이에요</h1><p>이 화면은 학원의 원장 계정만 이용할 수 있습니다.</p><Link href="/">PC 화면으로 이동</Link><SignOutButton /></div></main>}
  </AuthGate>;
}

function SignOutButton() {
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message ?? "로그아웃하지 못했습니다.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "로그아웃하지 못했습니다.");
    }
  }

  return <div><button type="button" className={styles.signOut} onClick={() => void signOut()}><LogOut size={16} /> 로그아웃</button>{error && <p className={styles.signOutError} role="alert">{error}</p>}</div>;
}

function OwnerDashboard({ academyName, userName }: { academyName: string; userName: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/owner-summary", { signal: controller.signal });
        if (!response.ok) {
          const result = await response.json() as { error?: { message?: string } };
          throw new Error(result.error?.message ?? "학원 현황을 불러오지 못했습니다.");
        }
        const data = await response.json() as Summary;
        if (!controller.signal.aborted) {
          setSummary(data);
          setError("");
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "학원 현황을 불러오지 못했습니다.");
        }
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setError("");
    setSummary(null);
    setAttempt((value) => value + 1);
  }

  return <main className={styles.page}>
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/intro" className={styles.logo}>euclion<span>.</span></Link>
        <SignOutButton />
      </header>
      <section className={styles.welcome}>
        <p className={styles.eyebrow}>원장님을 위한 오늘의 현황</p>
        <h1>{academyName}</h1>
        <p>{userName} 원장님, 학원 현황을 한눈에 확인하세요.</p>
      </section>

      <div className={styles.refreshBar}>
        <span>{summary ? <>확인 시각 <time dateTime={new Date(summary.updatedAt).toISOString()}>{new Date(summary.updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</time></> : "현황 확인"}</span>
        <button type="button" onClick={refresh}><RefreshCw size={15} /> 새로고침</button>
      </div>

      {error ? <div className={styles.message} role="alert"><p>{error}</p><button type="button" onClick={refresh}>다시 시도하기</button></div>
        : !summary ? <p className={styles.message} role="status">학원 현황을 불러오고 있어요.</p>
          : <>
            <section aria-labelledby="owner-status">
              <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>ACADEMY STATUS</p><h2 id="owner-status">지금 학원은</h2></div></div>
              <div className={styles.stats}>
                <article className={styles.stat}><span className={styles.icon}><UsersRound size={20} /></span><p>재원 학생</p><strong>{number(summary.students)}<small>명</small></strong><span>현재 재원 상태 기준</span></article>
                <article className={styles.stat}><span className={styles.icon}><Armchair size={20} /></span><p>빈 좌석</p><strong>{number(summary.emptySeats)}<small>석</small></strong><span>총 {number(summary.totalSeats)}석 중 미배정 좌석</span></article>
                <article className={styles.stat}><span className={styles.icon}><UserRoundCheck size={20} /></span><p>현재 등원 기록</p><strong>{number(summary.present)}<small>명</small></strong><span>오늘 좌석 입실 상태 기준</span></article>
              </div>
              <p className={styles.note}>등원 인원은 앱에 기록된 좌석 상태를 기준으로 하며 실제 인원과 다를 수 있어요. 지문기기는 아직 연결되지 않았습니다.</p>
              {summary.demoSeats > 0 && <p className={styles.note}>가상 좌석 {number(summary.demoSeats)}석은 빈 좌석에서 제외되며, 등원 인원에도 포함되지 않습니다.</p>}
            </section>

            <section className={styles.finance} aria-labelledby="owner-finance">
              <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>MONTHLY FINANCE</p><h2 id="owner-finance">{summary.period.replace("-", "년 ")}월 수납 현황</h2></div><span className={styles.icon}><WalletCards size={20} /></span></div>
              <dl className={styles.money}>
                <div><dt>이번 달 청구액 <small>청구 월 기준</small></dt><dd>{number(summary.billed)}원</dd></div>
                <div><dt>이번 달 수납액 <small>납부 처리 월 기준</small></dt><dd>{number(summary.received)}원</dd></div>
                <div><dt>이번 달 미납액 <small>이번 달 청구 중 미납</small></dt><dd>{number(summary.unpaid)}원</dd></div>
              </dl>
              <p className={styles.note}>직접 기록한 청구·납부 내역입니다. 이전 달 미납은 포함하지 않으며, 실제 결제·환불은 처리하지 않습니다.</p>
            </section>
            <OwnerAnalysis refresh={attempt} currentYear={Number(summary.period.slice(0, 4))} />
          </>}

      <footer className={styles.footer}><Link href="/">PC 화면으로 이동</Link><span>확인 시각과 날짜는 한국 시간 기준입니다.</span></footer>
    </div>
  </main>;
}
