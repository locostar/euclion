"use client";

import { useEffect, useState } from "react";
import styles from "./guardian-management.module.css";

type Link = { guardian_user_id: string; name: string; email: string; linked_at: number };
type Invitation = { id: string; created_at: number; expires_at: number };
type Management = { links: Link[]; invitations: Invitation[] };
type ErrorResult = { error?: { message?: string } };
const dateTime = (value: number) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });

export function GuardianManagement({ studentId }: { studentId: string }) {
  const [data, setData] = useState<Management | null>(null);
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/guardian/manage?studentId=${encodeURIComponent(studentId)}`, { signal: controller.signal });
        const result = await response.json() as Management & ErrorResult;
        if (!response.ok) throw new Error(result.error?.message ?? "보호자 연결을 불러오지 못했습니다.");
        if (!controller.signal.aborted) { setData(result); setError(""); }
      } catch (caught) {
        if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "보호자 연결을 불러오지 못했습니다.");
      }
    })();
    return () => controller.abort();
  }, [studentId, revision]);

  async function mutate(method: "POST" | "DELETE", body: object) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/guardian/manage", {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, ...body }),
      });
      const result = await response.json() as ErrorResult & { code?: string; expiresAt?: number };
      if (!response.ok) throw new Error(result.error?.message ?? "요청을 완료하지 못했습니다.");
      if (method === "POST") {
        if (!result.code || !result.expiresAt) throw new Error("발급된 코드를 확인하지 못했습니다. 다시 발급해 주세요.");
        setCode({ code: result.code, expiresAt: result.expiresAt });
      } else {
        setCode(null);
      }
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "요청을 완료하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return <section className={`panel ${styles.panel}`}>
    <div><h2>학부모 연결 관리</h2><p>보호자와 학생의 관계를 직접 확인한 후 신뢰할 수 있는 방법으로 코드를 전달해 주세요. 코드를 가진 사람은 학생의 출입 상태와 수강료를 볼 수 있습니다.</p></div>
    <button className="button button-outline" disabled={busy} onClick={() => void mutate("POST", {})}>일회용 코드 발급</button>
    {code && <div className={styles.code}><strong>이 코드는 지금만 볼 수 있습니다</strong><code>{code.code}</code><span>{dateTime(code.expiresAt)}까지 한 번 사용 가능</span></div>}
    {error && <p className="error-message" role="alert">{error}</p>}
    {!data ? <p>{error ? "연결 목록을 불러오지 못했습니다." : "연결 목록을 불러오고 있어요."}</p> : <>
      <h3>연결된 보호자</h3>
      {data.links.length === 0 ? <p>연결된 보호자가 없습니다.</p> : <ul className={styles.list}>{data.links.map((link) => <li key={link.guardian_user_id}><span><strong>{link.name}</strong><small>{link.email} · {dateTime(link.linked_at)} 연결</small></span><button type="button" disabled={busy} onClick={() => {
        if (window.confirm("이 보호자의 연결을 해제하고 이 학생의 미사용 코드도 모두 취소할까요?")) void mutate("DELETE", { kind: "link", guardianUserId: link.guardian_user_id });
      }}>연결 해제</button></li>)}</ul>}
      <h3>사용 대기 중인 코드</h3>
      {data.invitations.length === 0 ? <p>사용 가능한 코드가 없습니다.</p> : <ul className={styles.list}>{data.invitations.map((invitation) => <li key={invitation.id}><span>{dateTime(invitation.expires_at)} 만료<small>발급 {dateTime(invitation.created_at)}</small></span><button type="button" disabled={busy} onClick={() => {
        if (window.confirm("이 코드를 취소할까요?")) void mutate("DELETE", { kind: "invitation", invitationId: invitation.id });
      }}>코드 취소</button></li>)}</ul>}
    </>}
    <p>보호자 화면: <a href="/parent" target="_blank" rel="noreferrer">/parent</a> · 이메일이나 휴대전화 본인 인증은 아직 제공하지 않습니다.</p>
  </section>;
}
