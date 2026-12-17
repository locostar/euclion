"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AuthCard, AuthForm } from "../auth-gate";
import { authClient } from "@/lib/auth-client";
import type { PlatformContent } from "@/lib/platform-content";
import styles from "./page.module.css";

type Academy = { id: string; name: string; plan: Plan | null; status: Status | null; starts_on: string | null; ends_on: string | null; updated_at: number | null };
type Plan = "trial" | "monthly" | "yearly";
type Status = "trial" | "active" | "expired" | "canceled";
type Overview = { summary: { academies: number; owners: number; guardians: number; trials: number; active_subscriptions: number }; total: number; pageSize: number; academies: (Academy & { members: number; guardian_links: number })[] };
type Detail = { academy: Academy; members: { user_id: string; name: string; email: string; role: string; suspended: number }[]; memberTotal: number; links: { student_id: string; student_name: string; guardian_user_id: string; guardian_name: string; guardian_email: string }[]; linkTotal: number; pageSize: number };
type Audit = { entries: { id: string; action: string; created_at: number; academy_name: string | null; actor_name: string; target_name: string | null }[]; total: number; pageSize: number };
type ApiError = { error?: { message?: string } };
const plans: Record<Plan, string> = { trial: "무료 체험", monthly: "월간", yearly: "연간" };
const statuses: Record<Status, string> = { trial: "체험 중", active: "이용 중", expired: "기간 만료", canceled: "해지" };
const actions: Record<string, string> = { member_suspended: "학원 권한 정지", member_restored: "학원 권한 복구", guardian_unlinked: "학부모 연결 해제", subscription_updated: "구독 기록 수정", site_content_updated: "사이트 내용 수정" };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const body = await response.json() as T & ApiError;
  if (!response.ok) throw new Error(body.error?.message ?? "요청을 완료하지 못했습니다.");
  return body;
}

export default function AdminPage() {
  const { data: session, isPending, error, refetch } = authClient.useSession();
  if (isPending) return <AuthCard><div className="auth-loading">계정을 확인하고 있어요.</div></AuthCard>;
  if (error) return <AuthCard><div className="auth-content"><h1>계정을 확인하지 못했어요</h1><button className="button button-primary auth-submit" onClick={() => void refetch()}>다시 시도하기</button></div></AuthCard>;
  if (!session) return <AuthCard><AuthForm operator /></AuthCard>;
  return <Console key={session.session.id} userName={session.user.name} />;
}

function Console({ userName }: { userName: string }) {
  const [tab, setTab] = useState<"academies" | "content" | "audit">("academies");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [content, setContent] = useState<PlatformContent | null>(null);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const [memberPage, setMemberPage] = useState(1);
  const [linkPage, setLinkPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<Overview>(`/api/platform?page=${page}&search=${encodeURIComponent(query)}`, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setOverview(data);
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) { setOverview(null); setError(caught instanceof Error ? caught.message : "현황을 불러오지 못했습니다."); }
    });
    return () => controller.abort();
  }, [page, query, revision]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    void request<Detail>(`/api/platform/academy?id=${encodeURIComponent(selected)}&memberPage=${memberPage}&linkPage=${linkPage}`, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setDetail(data);
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) { setDetail(null); setError(caught instanceof Error ? caught.message : "학원 정보를 불러오지 못했습니다."); }
    });
    return () => controller.abort();
  }, [selected, memberPage, linkPage, revision]);

  useEffect(() => {
    if (tab !== "content" && tab !== "audit") return;
    const controller = new AbortController();
    if (tab === "content") {
      void request<PlatformContent>("/api/platform/content", { signal: controller.signal }).then((data) => {
        if (!controller.signal.aborted) setContent(data);
      }).catch((caught: unknown) => { if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "설정을 불러오지 못했습니다."); });
    } else {
      void request<Audit>(`/api/platform/audit?page=${auditPage}`, { signal: controller.signal }).then((data) => {
        if (!controller.signal.aborted) setAudit(data);
      }).catch((caught: unknown) => { if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "기록을 불러오지 못했습니다."); });
    }
    return () => controller.abort();
  }, [tab, auditPage, revision]);

  async function mutate(url: string, method: "PUT" | "PATCH" | "DELETE", body: object) {
    setBusy(true); setError(""); setNotice("");
    try {
      await request(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setNotice("변경 사항을 저장했습니다.");
      setRevision((value) => value + 1);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "변경하지 못했습니다.");
      return false;
    } finally { setBusy(false); }
  }

  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message ?? "로그아웃하지 못했습니다.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "로그아웃하지 못했습니다."); }
  }

  const shownDetail = detail?.academy.id === selected ? detail : null;
  return <main className={styles.page}><div className={styles.shell}>
    <header className={styles.header}><div><Link href="/intro" className={styles.logo}>euclion<span>.</span></Link><small>서비스 운영 관리자</small></div><div><span>{userName}님</span><button onClick={() => void signOut()}>로그아웃</button></div></header>
    <div className={styles.title}><p>PLATFORM ADMIN</p><h1>유클리온 운영 관리</h1><span>학원과 서비스 설정을 관리합니다.</span></div>
    <nav className={styles.tabs} aria-label="운영 관리 메뉴">
      {([["academies", "학원·구독 관리"], ["content", "사이트 내용"], ["audit", "관리 기록"]] as const).map(([key, label]) => <button key={key} className={tab === key ? styles.active : ""} onClick={() => { setTab(key); setError(""); setNotice(""); }}>{label}</button>)}
    </nav>
    <div className={styles.quick}><Link href="/">PC 화면</Link><Link href="/owner">원장 화면</Link><Link href="/parent">학부모 화면</Link><Link href="/pricing">요금 안내</Link></div>
    {error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}
    {!overview ? <section className={styles.card}><p>{error ? "운영자 권한과 로그인 계정을 확인해 주세요." : "운영 정보를 불러오고 있어요."}</p>{error && <button onClick={() => { setError(""); setRevision((value) => value + 1); }}>다시 시도하기</button>}</section> : <>
      {tab === "academies" && <>
        <div className={styles.stats}>{[["가입 학원", overview.summary.academies], ["원장 권한", overview.summary.owners], ["연결된 학부모 계정", overview.summary.guardians], ["기록상 체험 중", overview.summary.trials], ["기록상 구독 중", overview.summary.active_subscriptions]].map(([label, count]) => <div key={label}><span>{label}</span><strong>{count}</strong></div>)}</div>
        <section className={styles.card}><div className={styles.heading}><div><h2>가입 학원</h2><p>구독 상태는 운영자가 직접 기록한 값입니다.</p></div><form className={styles.search} onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}><input aria-label="학원 검색" placeholder="학원 이름 검색" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /><button type="submit">검색</button></form></div>
          <div className={styles.table}><table><thead><tr><th>학원</th><th>구성원</th><th>학부모 연결</th><th>구독 기록</th><th /></tr></thead><tbody>{overview.academies.map((academy) => <tr key={academy.id}><td>{academy.name}</td><td>{academy.members}명</td><td>{academy.guardian_links}건</td><td>{academy.plan && academy.status ? `${plans[academy.plan]} · ${statuses[academy.status]}` : "미기록"}</td><td><button onClick={() => { setSelected(academy.id); setDetail(null); setMemberPage(1); setLinkPage(1); }}>관리</button></td></tr>)}</tbody></table></div>
          {!overview.academies.length && <p>해당하는 학원이 없습니다.</p>}
          <Pager page={page} total={overview.total} pageSize={overview.pageSize} setPage={setPage} />
        </section>
        {selected && (!shownDetail ? <section className={styles.card}>학원 정보를 불러오고 있어요.</section> : <>
          <section className={styles.card}><div className={styles.heading}><div><h2>{shownDetail.academy.name} · 구독 기록</h2><p>기록만 저장합니다. 결제·무료 체험 적용·만료 차단은 작동하지 않습니다.</p></div><button onClick={() => setSelected("")}>닫기</button></div>
            <SubscriptionForm key={`${selected}:${shownDetail.academy.updated_at}`} academy={shownDetail.academy} busy={busy} save={(body) => mutate("/api/platform/subscription", "PUT", body)} />
          </section>
          <section className={styles.card}><h2>이 학원의 원장·직원</h2><p>정지 시 이 학원의 직원 권한만 중단됩니다. 계정과 학부모 화면은 유지됩니다. 본인의 권한은 정지할 수 없습니다.</p>
            <div className={styles.table}><table><thead><tr><th>이름</th><th>이메일</th><th>역할</th><th>상태</th><th /></tr></thead><tbody>{shownDetail.members.map((member) => <tr key={member.user_id}><td>{member.name}</td><td>{member.email}</td><td>{member.role === "owner" ? "원장" : member.role === "admin" ? "관리자" : "직원"}</td><td>{member.suspended ? "정지" : "이용 중"}</td><td><button disabled={busy} onClick={() => {
              const action = member.suspended ? "restore" : "suspend";
              if (window.confirm(`${member.name}님의 이 학원 권한을 ${member.suspended ? "복구" : "정지"}할까요?`)) void mutate("/api/platform/member", "PATCH", { organizationId: selected, userId: member.user_id, action });
            }}>{member.suspended ? "복구" : "정지"}</button></td></tr>)}</tbody></table></div>
            {!shownDetail.members.length && <p>등록된 구성원이 없습니다.</p>}<Pager page={memberPage} total={shownDetail.memberTotal} pageSize={shownDetail.pageSize} setPage={setMemberPage} />
          </section>
          <section className={styles.card}><h2>학부모·자녀 연결</h2><p>연결을 해제하면 해당 학생의 미사용 초대 코드도 취소됩니다. 다시 연결하려면 원장의 새 코드가 필요합니다.</p>
            <div className={styles.table}><table><thead><tr><th>학생</th><th>학부모</th><th>이메일</th><th /></tr></thead><tbody>{shownDetail.links.map((link) => <tr key={`${link.student_id}:${link.guardian_user_id}`}><td>{link.student_name}</td><td>{link.guardian_name}</td><td>{link.guardian_email}</td><td><button disabled={busy} onClick={() => {
              if (window.confirm(`${link.student_name} 학생과 ${link.guardian_name}님의 연결을 해제할까요?`)) void mutate("/api/platform/link", "DELETE", { organizationId: selected, studentId: link.student_id, guardianUserId: link.guardian_user_id });
            }}>연결 해제</button></td></tr>)}</tbody></table></div>
            {!shownDetail.links.length && <p>연결된 학부모가 없습니다.</p>}<Pager page={linkPage} total={shownDetail.linkTotal} pageSize={shownDetail.pageSize} setPage={setLinkPage} />
          </section>
        </>)}
      </>}
      {tab === "content" && <section className={styles.card}><h2>사이트 내용 수정</h2><p>저장 즉시 소개·요금 안내 화면에 반영됩니다. 안내 금액일 뿐 실제 결제나 구독이 생성되지 않습니다.</p>{content ? <ContentForm key={content.updated_at} content={content} busy={busy} save={(body) => mutate("/api/platform/content", "PUT", body)} /> : <p>설정을 불러오고 있어요.</p>}</section>}
      {tab === "audit" && <section className={styles.card}><h2>관리 기록</h2><p>운영자 화면에서 수행한 변경 이력입니다.</p>{audit ? <><div className={styles.table}><table><thead><tr><th>한국 시간</th><th>변경</th><th>학원</th><th>대상</th><th>운영자</th></tr></thead><tbody>{audit.entries.map((entry) => <tr key={entry.id}><td>{new Date(entry.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</td><td>{actions[entry.action] ?? entry.action}</td><td>{entry.academy_name ?? "-"}</td><td>{entry.target_name ?? "-"}</td><td>{entry.actor_name}</td></tr>)}</tbody></table></div>{!audit.entries.length && <p>아직 기록이 없습니다.</p>}<Pager page={auditPage} total={audit.total} pageSize={audit.pageSize} setPage={setAuditPage} /></> : <p>기록을 불러오고 있어요.</p>}</section>}
    </>}
    <footer className={styles.footer}>개인정보는 업무에 필요한 경우에만 확인해 주세요. 결제와 본인 인증은 아직 연동되지 않았습니다.</footer>
  </div></main>;
}

function Pager({ page, total, pageSize, setPage }: { page: number; total: number; pageSize: number; setPage: (value: number) => void }) {
  return <div className={styles.pager}><span>총 {total}건 · {page}페이지</span><button disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</button><button disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>다음</button></div>;
}

function SubscriptionForm({ academy, busy, save }: { academy: Academy; busy: boolean; save: (body: object) => Promise<boolean> }) {
  const [plan, setPlan] = useState<Plan>(academy.plan ?? "trial");
  const [status, setStatus] = useState<Status>(academy.status ?? "trial");
  const [startsOn, setStartsOn] = useState(academy.starts_on ?? "");
  const [endsOn, setEndsOn] = useState(academy.ends_on ?? "");
  return <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void save({ organizationId: academy.id, plan, status, startsOn, endsOn }); }}>
    <label>요금제<select value={plan} onChange={(event) => { const next = event.target.value as Plan; setPlan(next); if (next === "trial" && status === "active") setStatus("trial"); if (next !== "trial" && status === "trial") setStatus("active"); }}>{Object.entries(plans).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
    <label>기록 상태<select value={status} onChange={(event) => setStatus(event.target.value as Status)}>{Object.entries(statuses).filter(([value]) => plan === "trial" ? value !== "active" : value !== "trial").map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
    <label>시작일<input type="date" required value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></label><label>종료일<input type="date" required min={startsOn} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label><button type="submit" disabled={busy}>구독 기록 저장</button>
  </form>;
}

function ContentForm({ content, busy, save }: { content: PlatformContent; busy: boolean; save: (body: object) => Promise<boolean> }) {
  const [headline, setHeadline] = useState(content.intro_headline);
  const [subheadline, setSubheadline] = useState(content.intro_subheadline);
  const [description, setDescription] = useState(content.intro_description);
  const [monthly, setMonthly] = useState(String(content.monthly_price));
  const [yearly, setYearly] = useState(String(content.yearly_price));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({ introHeadline: headline, introSubheadline: subheadline, introDescription: description, monthlyPrice: Number(monthly), yearlyPrice: Number(yearly), updatedAt: content.updated_at });
  }
  return <form className={styles.form} onSubmit={submit}>
    <label>소개 제목 첫 줄<input required maxLength={50} value={headline} onChange={(event) => setHeadline(event.target.value)} /></label>
    <label>소개 제목 둘째 줄<input required maxLength={50} value={subheadline} onChange={(event) => setSubheadline(event.target.value)} /></label>
    <label className={styles.wide}>소개 설명<textarea required maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <label>월간 안내 금액 (원)<input type="number" required min={0} max={1000000000} step={1} value={monthly} onChange={(event) => setMonthly(event.target.value)} /></label>
    <label>연간 안내 금액 (원)<input type="number" required min={0} max={1000000000} step={1} value={yearly} onChange={(event) => setYearly(event.target.value)} /></label>
    <button type="submit" disabled={busy}>사이트에 반영</button>
  </form>;
}
