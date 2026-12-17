"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowDownToLine, GraduationCap, LogOut, RefreshCw, WalletCards } from "lucide-react";
import { AuthCard, AuthForm } from "../auth-gate";
import { authClient } from "@/lib/auth-client";
import { paymentMethodLabels, type PaymentMethod } from "@/lib/payment-method";
import styles from "./page.module.css";

type Child = { id: string; name: string; academy_name: string };
type Charge = {
  billing_period: string; amount: number; due_date: string; status: "unpaid" | "paid";
  paid_at: number | null; payment_method: PaymentMethod | null;
};
type Details = { child: Child; seat: { status: "present" | "absent" | "exited"; enteredAt: number | null } | null; charges: Charge[] };
type ErrorResult = { error?: { message?: string } };
const dateTime = (value: number) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const data = await response.json() as T & ErrorResult;
  if (!response.ok) throw new Error(data.error?.message ?? "요청을 완료하지 못했습니다.");
  return data;
}

export default function ParentPage() {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  if (isPending) return <AuthCard><div className="auth-loading">계정 정보를 확인하고 있어요.</div></AuthCard>;
  if (error) return <AuthCard><div className="auth-content"><h1>계정 정보를 확인하지 못했어요</h1><p>연결 상태를 확인한 후 다시 시도해 주세요.</p><button className="button button-primary auth-submit" onClick={() => void refetch()}>다시 시도하기</button></div></AuthCard>;
  if (!session) return <AuthCard><AuthForm guardian /></AuthCard>;
  return <ParentPortal key={session.session.id} userName={session.user.name} />;
}

function ParentPortal({ userName }: { userName: string }) {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [details, setDetails] = useState<Details | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await requestJson<{ children: Child[] }>("/api/guardian/children", { signal: controller.signal });
        if (!controller.signal.aborted) {
          setChildren(result.children);
          setSelectedId((id) => result.children.some((child) => child.id === id) ? id : result.children[0]?.id ?? "");
          setError("");
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setChildren(null);
          setError(caught instanceof Error ? caught.message : "자녀 목록을 불러오지 못했습니다.");
        }
      }
    })();
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const result = await requestJson<Details>(`/api/guardian/children?studentId=${encodeURIComponent(selectedId)}`, { signal: controller.signal });
        if (!controller.signal.aborted) { setDetails(result); setDetailError(""); }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setDetails(null);
          setDetailError(caught instanceof Error ? caught.message : "자녀 정보를 불러오지 못했습니다.");
        }
      }
    })();
    return () => controller.abort();
  }, [selectedId, revision]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await requestJson("/api/guardian/claim", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }),
      });
      setCode("");
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "연결하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message ?? "로그아웃하지 못했습니다.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "로그아웃하지 못했습니다.");
    }
  }

  const selectedDetails = details?.child.id === selectedId ? details : null;
  const seat = selectedDetails?.seat;
  const status = !seat || seat.status === "absent" ? "오늘 입실 기록 없음" : seat.status === "present" ? "입실로 기록됨" : "퇴실로 기록됨";
  return <main className={styles.page}><div className={styles.shell}>
    <header className={styles.header}><Link href="/intro" className={styles.logo}>euclion<span>.</span></Link><button type="button" onClick={() => void signOut()}><LogOut size={16} /> 로그아웃</button></header>
    <section className={styles.welcome}><p>EUCLION FOR PARENTS</p><h1>{userName}님, 안녕하세요</h1><span>우리 아이의 학원 소식을 확인해 보세요.</span></section>
    <section className={styles.connect}>
      <div><p className={styles.eyebrow}>CONNECT</p><h2>자녀 연결하기</h2><p>원장님께 받은 일회용 코드를 입력해 주세요. 자녀가 여러 명이면 각각 연결할 수 있어요.</p></div>
      <form onSubmit={connect}><label htmlFor="guardian-code">자녀 연결 코드</label><div><input id="guardian-code" required maxLength={64} autoComplete="off" spellCheck={false} placeholder="예: ABCD1234-..." value={code} onChange={(event) => setCode(event.target.value)} /><button type="submit" disabled={pending}>{pending ? "연결 중" : "연결하기"}</button></div></form>
      <small>코드는 발급 후 24시간 동안 한 번 사용할 수 있습니다. 본인 확인은 원장님이 직접 진행합니다.</small>
    </section>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.sectionTitle}><div><p className={styles.eyebrow}>MY CHILDREN</p><h2>연결된 자녀</h2></div><button type="button" onClick={() => { setDetails(null); setDetailError(""); setRevision((value) => value + 1); }}><RefreshCw size={15} /> 새로고침</button></div>
    {!children ? <p className={styles.message}>{error ? "목록을 불러오지 못했습니다. 새로고침해 주세요." : "자녀 목록을 불러오고 있어요."}</p> : children.length === 0 ? <p className={styles.message}>아직 연결된 자녀가 없습니다. 원장님께 코드를 요청해 주세요.</p> : <>
      <div className={styles.tabs} role="group" aria-label="자녀 선택">{children.map((child) => <button key={child.id} type="button" className={child.id === selectedId ? styles.active : ""} aria-pressed={child.id === selectedId} onClick={() => { setDetailError(""); setSelectedId(child.id); }}>{child.name}<small>{child.academy_name}</small></button>)}</div>
      {detailError ? <p className={styles.error} role="alert">{detailError}</p> : !selectedDetails ? <p className={styles.message}>자녀 정보를 불러오고 있어요.</p> : <>
        <section className={styles.card}>
          <div className={styles.cardHeading}><div><p className={styles.eyebrow}>TODAY</p><h2>오늘의 좌석 출입 상태</h2></div><span className={styles.icon}><ArrowDownToLine size={20} /></span></div>
          <strong className={styles.seatStatus}>{status}</strong>
          {seat?.enteredAt && <p>마지막 입실 기록: {dateTime(seat.enteredAt)}</p>}
          <p className={styles.note}>앱에 기록된 좌석 상태이며 실제 출입과 다를 수 있어요. 지문기기는 아직 연결되지 않았고 과거 등·하원 이력은 제공하지 않습니다.</p>
        </section>
        <section className={styles.card}>
          <div className={styles.cardHeading}><div><p className={styles.eyebrow}>TUITION</p><h2>수강료 청구·납부 내역</h2></div><span className={styles.icon}><WalletCards size={20} /></span></div>
          <p className={styles.note}>학원에서 직접 기록한 전체 내역입니다. 이 화면에서는 결제할 수 없습니다.</p>
          {selectedDetails.charges.length === 0 ? <p className={styles.empty}>기록된 청구 내역이 없습니다.</p> : <ul className={styles.charges}>{selectedDetails.charges.map((charge) => <li key={charge.billing_period}>
            <div><strong>{charge.billing_period.replace("-", "년 ")}월 청구</strong><span>납부 기한 {charge.due_date.replaceAll("-", ".")}</span>{charge.status === "paid" && <span>납부 처리 {charge.paid_at ? dateTime(charge.paid_at) : "날짜 미기록"} · {charge.payment_method ? paymentMethodLabels[charge.payment_method] : "수단 미기록"}</span>}</div>
            <div className={styles.chargeAmount}><strong>{charge.amount.toLocaleString("ko-KR")}원</strong><span className={charge.status === "paid" ? styles.paid : styles.unpaid}>{charge.status === "paid" ? "납부 완료" : "미납"}</span></div>
          </li>)}</ul>}
        </section>
      </>}
    </>}
    <footer className={styles.footer}><GraduationCap size={16} /> 문의 사항은 학원에 직접 연락해 주세요. · 모든 시각은 한국 시간 기준</footer>
  </div></main>;
}
