import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { getPlatformContent } from "@/lib/platform-content";
import layout from "../intro/page.module.css";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Pricing() {
  const content = await getPlatformContent();
  const monthlyYear = content.monthly_price * 12;
  const savings = monthlyYear - content.yearly_price;
  return (
    <main className={layout.page}>
      <header className={layout.header}>
        <Link className={layout.logo} href="/intro">euclion<span>.</span></Link>
        <nav className={layout.nav} aria-label="구독 안내 메뉴">
          <Link href="/intro">서비스 소개</Link>
          <Link className={layout.login} href="/">로그인</Link>
        </nav>
      </header>

      <section className={styles.main}>
        <div className={styles.heading}>
          <p className={layout.eyebrow}>EUCLION PRICING</p>
          <h1>학원에 맞는 구독을<br /><span>미리 살펴보세요.</span></h1>
          <p>한 달 무료 체험 후 월간 또는 연간 구독을 선택하는 요금제를 준비하고 있어요.</p>
        </div>

        <div className={styles.notice} role="note">
          <strong>구독 서비스 준비 중</strong>
          <p>아래 요금은 계획 중인 금액으로 변경될 수 있어요. 무료 체험 기간 적용, 구독 신청과 결제 기능은 아직 제공되지 않습니다.</p>
        </div>

        <div className={styles.plans}>
          <article className={styles.card}>
            <p className={styles.label}>먼저 살펴보기</p>
            <h2>무료 체험</h2>
            <p className={styles.description}>유클리온이 학원에 맞는지 알아볼 수 있도록 준비하고 있어요.</p>
            <p className={styles.price}><strong>0원</strong><span> / 1개월</span></p>
            <p className={styles.detail}>학원 등록 시점부터 한 달간 체험 예정</p>
            <span className={styles.status}>체험 기능 준비 중</span>
          </article>
          <article className={styles.card}>
            <p className={styles.label}>가볍게 시작하기</p>
            <h2>월간 구독</h2>
            <p className={styles.description}>한 달 단위로 이용하는 구독 요금제예요.</p>
            <p className={styles.price}><strong>{content.monthly_price.toLocaleString("ko-KR")}원</strong><span> / 월</span></p>
            <p className={styles.detail}>1년간 이용 시 총 {monthlyYear.toLocaleString("ko-KR")}원</p>
            <span className={styles.status}>구독 신청 준비 중</span>
          </article>
          <article className={styles.card}>
            <p className={styles.label}>{savings > 0 ? `1년 이용 시 ${savings.toLocaleString("ko-KR")}원 절약` : "1년 단위 이용"}</p>
            <h2>연간 구독</h2>
            <p className={styles.description}>장기간 이용을 계획하는 학원을 위한 요금제예요.</p>
            <p className={styles.price}><strong>{content.yearly_price.toLocaleString("ko-KR")}원</strong><span> / 년</span></p>
            <p className={styles.detail}>{savings > 0 ? "월간 구독을 12개월 이용하는 것보다 절약" : "1년 단위로 이용하는 예정 요금"}</p>
            <span className={styles.status}>구독 신청 준비 중</span>
          </article>
        </div>

        <section className={styles.features}>
          <div>
            <p className={layout.eyebrow}>EUCLION FEATURES</p>
            <h2>이런 업무를 한곳에서</h2>
            <p>유클리온이 제공하는 기능을 먼저 살펴보세요.</p>
          </div>
          <ul>
            <li><Check size={18} aria-hidden="true" /> 학생·반 정보와 상담 기록</li>
            <li><Check size={18} aria-hidden="true" /> 좌석 배치 및 출결 상태 확인</li>
            <li><Check size={18} aria-hidden="true" /> 수강료 청구와 수납 기록</li>
            <li><Check size={18} aria-hidden="true" /> 모의고사와 학생·진학 분석</li>
          </ul>
        </section>

        <section className={styles.information}>
          <h2>구독 안내</h2>
          <div><h3>무료 체험이 바로 시작되나요?</h3><p>아직 아니에요. 한 달 체험 기간 적용과 만료 후 이용 제한은 준비 중입니다.</p></div>
          <div><h3>결제나 자동 갱신을 신청할 수 있나요?</h3><p>아직 구독 결제 기능이 없어요. 결제·갱신 방식과 해지·환불 정책은 확정 후 안내할 예정입니다.</p></div>
          <div><h3>표시된 금액이 최종 요금인가요?</h3><p>현재는 계획 중인 요금이에요. 부가세 포함 여부를 포함한 상세 요금은 확정 후 안내할게요.</p></div>
        </section>

        <div className={styles.links}>
          <Link href="/intro"><ArrowLeft size={16} /> 서비스 소개 보기</Link>
          <Link className={layout.primary} href="/">로그인 / 계정 만들기 <ArrowRight size={17} /></Link>
        </div>
      </section>
      <footer className={layout.footer}>© Euclion · 학원 운영을 위한 공간</footer>
    </main>
  );
}
