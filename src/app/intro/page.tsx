import Link from "next/link";
import { ArrowRight, BookOpen, LayoutDashboard, UsersRound, WalletCards } from "lucide-react";
import { getPlatformContent } from "@/lib/platform-content";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export default async function Introduction() {
  const content = await getPlatformContent();
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.logo} href="/intro">euclion<span>.</span></Link>
        <nav className={styles.nav} aria-label="소개 페이지 메뉴">
          <a href="#features">주요 기능</a>
          <a href="#examples">활용 예시</a>
          <Link href="/pricing">요금 안내</Link>
          <Link className={styles.login} href="/">로그인</Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}>학원 운영을 위한 하나의 공간</p>
          <h1>{content.intro_headline}<br /><span>{content.intro_subheadline}</span></h1>
          <p className={styles.lead}>{content.intro_description}</p>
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
          <article><span>01</span><h3>학생과 상담</h3><p>학생의 학교·학년과 수강 정보를 관리하고 상담 내용과 후속 조치를 기록해요.</p></article>
          <article><span>02</span><h3>반과 좌석</h3><p>반별 수강료와 운영 기간을 설정하고, 좌석 배치와 출결 상태를 확인해요.</p></article>
          <article><span>03</span><h3>수강료와 수납</h3><p>학생별 청구와 수납 내역을 기록하고 월별 수납 현황을 살펴봐요.</p></article>
          <article><span>04</span><h3>학습 기록</h3><p>모의고사와 영단어 결과를 기록하고 최근 모의고사 등급 추이를 확인해요.</p></article>
          <article><span>05</span><h3>학생·진학 분석</h3><p>직접 저장한 학교·학년별 재원 인원을 비교하고 학생별 진학 결과를 기록해요.</p></article>
          <article><span>06</span><h3>직원과 함께</h3><p>원장이 발급한 학원 고유번호와 초대번호로 직원이 같은 학원에 참여해요.</p></article>
        </div>
      </section>

      <section className={styles.examplesSection} id="examples">
        <div className={styles.examplesInner}>
          <p className={styles.eyebrow}>HOW IT WORKS</p>
          <h2>이럴 때 활용해 보세요</h2>
          <p className={styles.sectionLead}>학원에서 자주 만나는 상황을 예시로 살펴보세요. 아래 이름과 금액은 모두 가상의 데이터입니다.</p>

          <div className={styles.examples}>
            <article className={styles.example}>
              <div className={styles.exampleText}>
                <span className={styles.exampleNumber}>01 / 학생 등록</span>
                <h3>새 학생이 등록했을 때</h3>
                <p>학생의 학교, 학년, 연락처와 수강할 반을 입력해요. 등록한 반의 수강료와 좌석 원비를 반영해 월 수강료를 확인할 수 있어요.</p>
                <ul><li>재원·퇴원 학생을 구분해 관리</li><li>학생별 수강료 조정과 사유 기록</li><li>등록일 기준 최초 청구 생성</li></ul>
              </div>
              <div className={styles.exampleCard}>
                <div className={styles.cardHeader}><strong>학생 등록 예시</strong><span>가상 데이터</span></div>
                <dl><div><dt>학생</dt><dd>김예시 · 고2</dd></div><div><dt>수강 반</dt><dd>고2 수학반</dd></div><div><dt>반 수강료</dt><dd>300,000원</dd></div><div><dt>좌석 원비</dt><dd>50,000원</dd></div><div className={styles.total}><dt>월 수강료</dt><dd>350,000원</dd></div></dl>
              </div>
            </article>

            <article className={styles.example}>
              <div className={styles.exampleText}>
                <span className={styles.exampleNumber}>02 / 수강료 관리</span>
                <h3>이번 달 수납을 확인할 때</h3>
                <p>청구 내역에서 납부일과 미납 상태를 살펴보고, 실제로 수납한 뒤 납부 완료와 결제 수단을 직접 기록해요.</p>
                <ul><li>납부 기한과 7일 이내 미납 표시</li><li>기록한 납부 내역을 월별로 분석</li><li>정기 청구 생성 지원</li></ul>
                <p className={styles.disclaimer}>실제 결제·환불이나 카카오톡 메시지 자동 발송은 지원하지 않아요.</p>
              </div>
              <div className={styles.exampleCard}>
                <div className={styles.cardHeader}><strong>청구 내역 예시</strong><span>가상 데이터</span></div>
                <div className={styles.exampleRow}><div><strong>김예시</strong><small>수학반 · 납부일 15일</small></div><div><strong>350,000원</strong><small className={styles.unpaid}>미납</small></div></div>
                <div className={styles.exampleRow}><div><strong>이예시</strong><small>영어반 · 납부일 20일</small></div><div><strong>300,000원</strong><small className={styles.paid}>납부 완료 · 계좌이체</small></div></div>
                <p className={styles.cardCaption}>납부 상태와 결제 수단은 직접 기록해요.</p>
              </div>
            </article>

            <article className={styles.example}>
              <div className={styles.exampleText}>
                <span className={styles.exampleNumber}>03 / 좌석 관리</span>
                <h3>학생에게 좌석을 배정할 때</h3>
                <p>좌석 배치도에서 미배정 학생을 선택하고 빈 좌석을 눌러 배정해요. 좌석 화면에서 출결 상태를, 학생 상세에서 좌석 이동 기록을 확인할 수 있어요.</p>
                <ul><li>8개 방, 총 64석의 배치도</li><li>홀수 방은 남학생, 짝수 방은 여학생 전용</li><li>퇴원 처리 시 좌석 자동 해제</li></ul>
                <p className={styles.disclaimer}>지문 판독기는 아직 연결되지 않았어요.</p>
              </div>
              <div className={styles.exampleCard}>
                <div className={styles.cardHeader}><strong>좌석 배치 예시</strong><span>가상 데이터</span></div>
                <p className={styles.cardCaption}>1번 방 · 남학생</p>
                <div className={styles.seatGrid}><span>01<small>김예시</small></span><span>02<small>이예시</small></span><span>03<small>비어 있음</small></span><span>04<small>비어 있음</small></span></div>
                <p className={styles.cardCaption}>학생을 선택한 후 빈 좌석을 눌러 배정해요.</p>
              </div>
            </article>

            <article className={styles.example}>
              <div className={styles.exampleText}>
                <span className={styles.exampleNumber}>04 / 상담과 학습</span>
                <h3>상담 후 다음 할 일을 남길 때</h3>
                <p>학생별 상담 내용과 후속 조치를 기록해 다음 상담 때 이어서 볼 수 있어요. 모의고사 과목별 성적과 영단어 결과도 직접 입력해 관리해요.</p>
                <ul><li>상담 내용과 후속 조치 기록</li><li>모의고사 등급·원점수 입력</li><li>최근 8회차 과목별 등급 추이 확인</li></ul>
              </div>
              <div className={styles.exampleCard}>
                <div className={styles.cardHeader}><strong>상담 기록 예시</strong><span>가상 데이터</span></div>
                <dl><div><dt>학생</dt><dd>김예시</dd></div><div><dt>상담 내용</dt><dd>수학 학습 계획 점검</dd></div><div><dt>후속 조치</dt><dd>다음 상담에서 학습 현황 확인</dd></div></dl>
                <div className={styles.recordTag}>모의고사 결과도 학생별로 기록</div>
              </div>
            </article>

            <article className={styles.example}>
              <div className={styles.exampleText}>
                <span className={styles.exampleNumber}>05 / 학생·진학 분석</span>
                <h3>학교별 재원 현황을 비교할 때</h3>
                <p>월말 학교·학년별 인원을 직접 저장하고 전년 같은 달 또는 전년도 12월과 비교해요. 학생별 대학·학과와 진학 결과도 기록할 수 있어요.</p>
                <ul><li>현재 재원 현황을 불러와 월말 자료 작성</li><li>학교·학년별 저장 인원 비교</li><li>학생별 대학·학과·결과 메모</li></ul>
                <p className={styles.disclaimer}>과거 인원과 진학 결과는 직접 저장해야 하며, 공식 입결은 자동 조회하지 않아요.</p>
              </div>
              <div className={styles.exampleCard}>
                <div className={styles.cardHeader}><strong>재원 분석 예시</strong><span>가상 데이터</span></div>
                <dl><div><dt>학교 · 학년</dt><dd>예시고 · 고2</dd></div><div><dt>전년 같은 달</dt><dd>8명</dd></div><div className={styles.total}><dt>이번 달 저장 인원</dt><dd>12명</dd></div></dl>
                <p className={styles.cardCaption}>저장된 월별 자료를 기준으로 비교해요.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className={styles.startSection}>
        <p className={styles.eyebrow}>GET STARTED</p>
        <h2>시작은 간단하게</h2>
        <div className={styles.steps}>
          <div><span>1</span><h3>계정 만들기</h3><p>이메일과 비밀번호로 계정을 만드세요.</p></div>
          <div><span>2</span><h3>학원 등록 또는 참여</h3><p>새 학원을 등록하거나 초대번호로 기존 학원에 참여하세요.</p></div>
          <div><span>3</span><h3>운영 정보 기록</h3><p>반과 학생 정보를 등록하고 필요한 업무부터 시작하세요.</p></div>
        </div>
      </section>

      <section className={styles.pricing} id="pricing">
        <div><p className={styles.eyebrow}>이용 안내</p><h2>함께 만들어가는 유클리온</h2><p>무료 체험과 구독 요금제를 준비하고 있어요. 계획 중인 요금을 확인해 보세요.</p></div>
        <Link className={styles.primary} href="/pricing">요금 안내 보기 <ArrowRight size={17} /></Link>
      </section>
      <footer className={styles.footer}>© Euclion · 학원 운영을 위한 공간</footer>
    </main>
  );
}
