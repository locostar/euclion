import Link from "next/link";
import { ArrowRight, BookOpen, LayoutDashboard, UsersRound, WalletCards } from "lucide-react";
import styles from "./page.module.css";

export default function Introduction() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.logo} href="/intro">euclion<span>.</span></Link>
        <nav className={styles.nav} aria-label="소개 페이지 메뉴">
          <a href="#features">주요 기능</a>
          <a href="#pricing">이용 안내</a>
          <Link className={styles.login} href="/">로그인</Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>학원 운영을 위한 하나의 공간</p>
          <h1>바쁜 학원의 하루,<br /><span>유클리온과 함께.</span></h1>
          <p className={styles.lead}>학생부터 수업, 수강료까지. 흩어진 학원 업무를 한곳에서 관리하세요.</p>
          <Link className={styles.primary} href="/">유클리온 시작하기 <ArrowRight size={17} /></Link>
          <p className={styles.note}>계정 생성 후 새 학원을 등록하거나 기존 학원에 참여할 수 있어요.</p>
        </div>
        <div className={styles.preview} aria-label="유클리온에서 관리할 수 있는 업무">
          <span className={styles.previewLabel}>EUCLION WORKSPACE</span>
          <h2>학원 운영을 한눈에</h2>
          <p>매일 확인하는 업무를 더 간편하게</p>
          <div className={styles.previewGrid}>
            <div><UsersRound size={20} /><strong>학생 관리</strong><span>등록부터 상담까지</span></div>
            <div><BookOpen size={20} /><strong>수업 관리</strong><span>반과 수업 정보</span></div>
            <div><WalletCards size={20} /><strong>수강료 관리</strong><span>청구와 수납 기록</span></div>
            <div><LayoutDashboard size={20} /><strong>대시보드</strong><span>주요 현황 확인</span></div>
          </div>
        </div>
      </section>

      <section className={styles.section} id="features">
        <p className={styles.eyebrow}>FEATURES</p>
        <h2>학원 운영에 필요한 기능을 한곳에</h2>
        <div className={styles.features}>
          <article><span>01</span><h3>학생과 상담</h3><p>학생 정보와 상담 내용을 기록하고 재원 현황을 살펴보세요.</p></article>
          <article><span>02</span><h3>반과 좌석</h3><p>반 정보를 관리하고 좌석 배치와 출결 상태를 확인하세요.</p></article>
          <article><span>03</span><h3>수강료와 수납</h3><p>청구와 납부 내역을 기록하고 월별 수납 현황을 확인하세요.</p></article>
        </div>
      </section>

      <section className={styles.pricing} id="pricing">
        <div><p className={styles.eyebrow}>이용 안내</p><h2>함께 만들어가는 유클리온</h2><p>구독 요금과 무료 체험 정책은 준비 중입니다. 확정 후 안내할게요.</p></div>
        <Link className={styles.primary} href="/">로그인 / 계정 만들기 <ArrowRight size={17} /></Link>
      </section>
      <footer className={styles.footer}>© Euclion · 학원 운영을 위한 공간</footer>
    </main>
  );
}
