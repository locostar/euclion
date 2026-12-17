import { apiError, apiJson, getAcademyContext } from "@/lib/api-context";

export async function GET(request: Request) {
  const result = await getAcademyContext(request);
  if ("response" in result) return result.response;
  if (result.context.role !== "owner") return apiError(403, "OWNER_REQUIRED", "원장 계정만 이용할 수 있습니다.");

  const { env, organizationId } = result.context;
  const yearText = new URL(request.url).searchParams.get("year");
  if (yearText !== null && !/^(19\d{2}|20\d{2}|2100)$/.test(yearText)) {
    return apiError(400, "INVALID_YEAR", "시즌 연도를 확인해 주세요.");
  }
  const [grouped, seasons] = await Promise.all([env.DB.batch([
    env.DB.prepare(`SELECT COALESCE(NULLIF(grade, ''), '미지정') AS label, COUNT(*) AS count
      FROM students WHERE organization_id = ? AND status = 'active'
      GROUP BY label ORDER BY count DESC, label`).bind(organizationId),
    env.DB.prepare(`SELECT COALESCE(NULLIF(CASE WHEN grade IN ('재수','삼수','N수') THEN graduated_school ELSE school END, ''), '미지정') AS label, COUNT(*) AS count
      FROM students WHERE organization_id = ? AND status = 'active'
      GROUP BY label ORDER BY count DESC, label`).bind(organizationId),
    env.DB.prepare(`SELECT grade, COALESCE(NULLIF(graduated_school, ''), '미지정') AS school, COUNT(*) AS count
      FROM students WHERE organization_id = ? AND status = 'active' AND grade IN ('재수','삼수','N수')
      GROUP BY grade, school ORDER BY count DESC, grade, school`).bind(organizationId),
    env.DB.prepare(`SELECT university AS label, COUNT(DISTINCT student_id) AS count FROM student_admission_results
      WHERE organization_id = ? AND outcome = '진학' GROUP BY university ORDER BY count DESC, label`).bind(organizationId),
    env.DB.prepare(`SELECT cohort AS grade, COALESCE(NULLIF(graduated_school, ''), '미지정') AS school, university, COUNT(DISTINCT student_id) AS count
      FROM student_admission_results WHERE organization_id = ? AND outcome = '진학' AND cohort IN ('재수','삼수','N수')
      GROUP BY grade, school, university ORDER BY count DESC, grade, school, university`).bind(organizationId),
  ]), env.DB.prepare("SELECT start_year FROM winter_school_seasons WHERE organization_id = ? ORDER BY start_year DESC").bind(organizationId).all<{ start_year: number }>()]);
  const [grades, schools, repeatSchools, universities, pathways] = grouped;
  const years = seasons.results.map((season) => Number(season.start_year));
  const selectedYear = yearText === null ? years[0] : Number(yearText);
  if (selectedYear !== undefined && !years.includes(selectedYear)) {
    return apiError(404, "SEASON_NOT_FOUND", "시즌을 찾을 수 없습니다.");
  }

  let winter = null;
  if (selectedYear !== undefined) {
    const [winterGrouped, winterTotal] = await Promise.all([env.DB.batch([
      env.DB.prepare(`SELECT grade AS label, COUNT(*) AS count FROM winter_school_participants
        WHERE organization_id = ? AND start_year = ? GROUP BY grade ORDER BY count DESC, label`).bind(organizationId, selectedYear),
      env.DB.prepare(`SELECT school AS label, COUNT(*) AS count FROM winter_school_participants
        WHERE organization_id = ? AND start_year = ? GROUP BY school ORDER BY count DESC, label`).bind(organizationId, selectedYear),
      env.DB.prepare(`SELECT grade, school, COUNT(*) AS count FROM winter_school_participants
        WHERE organization_id = ? AND start_year = ? AND grade IN ('재수','삼수','N수')
        GROUP BY grade, school ORDER BY count DESC, grade, school`).bind(organizationId, selectedYear),
      env.DB.prepare(`SELECT a.university AS label, COUNT(DISTINCT a.student_id) AS count
        FROM student_admission_results a
        JOIN winter_school_participants p ON p.organization_id = a.organization_id AND p.student_id = a.student_id
        WHERE p.organization_id = ? AND p.start_year = ? AND a.outcome = '진학' AND a.admission_year >= p.start_year
        GROUP BY a.university ORDER BY count DESC, label`).bind(organizationId, selectedYear),
      env.DB.prepare(`SELECT p.grade, p.school, a.university, COUNT(DISTINCT a.student_id) AS count
        FROM student_admission_results a
        JOIN winter_school_participants p ON p.organization_id = a.organization_id AND p.student_id = a.student_id
        WHERE p.organization_id = ? AND p.start_year = ? AND p.grade IN ('재수','삼수','N수')
          AND a.outcome = '진학' AND a.admission_year >= p.start_year
        GROUP BY p.grade, p.school, a.university ORDER BY count DESC, p.grade, p.school, a.university`).bind(organizationId, selectedYear),
    ]), env.DB.prepare("SELECT COUNT(*) AS count FROM winter_school_participants WHERE organization_id = ? AND start_year = ?").bind(organizationId, selectedYear).first<{ count: number }>()]);
    if (!winterTotal) return apiError(500, "ANALYSIS_UNAVAILABLE", "윈터스쿨 자료를 불러오지 못했습니다.");
    const [winterGrades, winterSchools, winterRepeatSchools, winterUniversities, winterPathways] = winterGrouped;
    winter = {
      year: selectedYear,
      total: winterTotal.count,
      grades: winterGrades.results,
      schools: winterSchools.results,
      repeatSchools: winterRepeatSchools.results,
      universities: winterUniversities.results,
      pathways: winterPathways.results,
    };
  }
  return apiJson({
    current: { grades: grades.results, schools: schools.results, repeatSchools: repeatSchools.results, universities: universities.results, pathways: pathways.results },
    years,
    winter,
  });
}
