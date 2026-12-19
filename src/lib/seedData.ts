import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDays, dateStrToTimestamp, getTodayDateStr } from './dates';

export async function seedSampleInstitutionData(adminUid: string): Promise<void> {
  const today = getTodayDateStr();
  const currentMonth = today.slice(0, 7);
  const currentSession = '2026-27';
  const currentSemester = 'Fall 2026';
  const prevSemester = 'Spring 2026';

  const departments = [
    {
      id: 'dept_cs',
      name: 'Computer Science & Engineering',
      code: 'CSE',
      description: 'Core computing, artificial systems, distributed architecture, and software engineering.',
      headEmail: 'ananya.rao@facultyledger.edu',
      headName: 'Dr. Ananya Rao',
    },
    {
      id: 'dept_me',
      name: 'Mechanical Engineering',
      code: 'MECH',
      description: 'Thermodynamics, robotics, precision manufacturing, and sustainable energy labs.',
      headEmail: 'vikram.desai@facultyledger.edu',
      headName: 'Prof. Vikram Desai',
    },
    {
      id: 'dept_ba',
      name: 'School of Business & Economics',
      code: 'BUS',
      description: 'Finance, quantitative economics, operations strategy, and leadership studies.',
      headEmail: 'claire.bennett@facultyledger.edu',
      headName: 'Dr. Claire Bennett',
    },
  ];

  const faculty = [
    { id: 'fac_cs_1', name: 'Dr. Ananya Rao', email: 'ananya.rao@facultyledger.edu', employeeId: 'EMP-101', designation: 'Professor & Dept. Head', departmentId: 'dept_cs', role: 'dept_head' },
    { id: 'fac_cs_2', name: 'Dr. Rohan Kulkarni', email: 'rohan.kulkarni@facultyledger.edu', employeeId: 'EMP-102', designation: 'Associate Professor', departmentId: 'dept_cs', role: 'faculty' },
    { id: 'fac_cs_3', name: 'Ms. Elena Alvarez', email: 'elena.alvarez@facultyledger.edu', employeeId: 'EMP-103', designation: 'Assistant Professor', departmentId: 'dept_cs', role: 'faculty' },
    { id: 'fac_me_1', name: 'Prof. Vikram Desai', email: 'vikram.desai@facultyledger.edu', employeeId: 'EMP-201', designation: 'Professor & Dept. Head', departmentId: 'dept_me', role: 'dept_head' },
    { id: 'fac_me_2', name: 'Dr. Marcus Lin', email: 'marcus.lin@facultyledger.edu', employeeId: 'EMP-202', designation: 'Associate Professor', departmentId: 'dept_me', role: 'faculty' },
    { id: 'fac_me_3', name: 'Dr. Farah Haddad', email: 'farah.haddad@facultyledger.edu', employeeId: 'EMP-203', designation: 'Assistant Professor', departmentId: 'dept_me', role: 'faculty' },
    { id: 'fac_ba_1', name: 'Dr. Claire Bennett', email: 'claire.bennett@facultyledger.edu', employeeId: 'EMP-301', designation: 'Professor & Dept. Head', departmentId: 'dept_ba', role: 'dept_head' },
    { id: 'fac_ba_2', name: 'Prof. David Okafor', email: 'david.okafor@facultyledger.edu', employeeId: 'EMP-302', designation: 'Associate Professor', departmentId: 'dept_ba', role: 'faculty' },
    { id: 'fac_ba_3', name: 'Dr. Meera Nair', email: 'meera.nair@facultyledger.edu', employeeId: 'EMP-303', designation: 'Assistant Professor', departmentId: 'dept_ba', role: 'faculty' },
  ];

  const categories = [
    { id: 'cat_teaching', name: 'Teaching', code: 'teaching', color: '#1B3B6F', isSystem: true, requiresLectureDetails: true, requiresAdminDetails: false, description: 'Classroom lectures, laboratory sessions, and tutorials.' },
    { id: 'cat_research', name: 'Research', code: 'research', color: '#0F766E', isSystem: true, requiresLectureDetails: false, requiresAdminDetails: false, description: 'Journal manuscripts, grant writing, lab experiments, and peer review.' },
    { id: 'cat_admin', name: 'Administrative', code: 'administrative', color: '#475569', isSystem: true, requiresLectureDetails: false, requiresAdminDetails: true, description: 'Committee meetings, scheduling, examination duty, and compliance.' },
    { id: 'cat_mentorship', name: 'Mentorship & Advising', code: 'mentorship', color: '#6D4C9E', isSystem: false, requiresLectureDetails: false, requiresAdminDetails: false, description: 'Student thesis supervision, office hours, and career advising.' },
    { id: 'cat_accreditation', name: 'Accreditation & Quality', code: 'accreditation', color: '#A66E14', isSystem: false, requiresLectureDetails: false, requiresAdminDetails: true, description: 'Outcome-based education reviews and institutional audits.' },
  ];

  const kpis = [
    { id: 'kpi_teaching_hrs', name: 'Teaching Hours', description: 'Monthly lecture and lab instruction hours delivered.', categoryId: 'cat_teaching', unit: 'hours', monthlyTarget: 42, weight: 35 },
    { id: 'kpi_research_hrs', name: 'Research Output Hours', description: 'Dedicated hours on publications, grants, and research supervision.', categoryId: 'cat_research', unit: 'hours', monthlyTarget: 28, weight: 30 },
    { id: 'kpi_admin_hrs', name: 'Administrative Contribution', description: 'Governance, committee service, and institutional operations.', categoryId: 'cat_admin', unit: 'hours', monthlyTarget: 16, weight: 15 },
    { id: 'kpi_lectures', name: 'Lectures Delivered', description: 'Count of scheduled classroom or lab sessions completed.', categoryId: 'cat_teaching', unit: 'lectures', monthlyTarget: 14, weight: 10 },
    { id: 'kpi_consistency', name: 'Daily Log Consistency', description: 'Distinct working days logged on time during the month.', categoryId: 'all', unit: 'days', monthlyTarget: 16, weight: 10 },
  ];

  const goals = [
    { id: 'goal_1', title: 'Complete Fall 2026 Syllabus Audits', description: 'Finish outcome mapping across all core undergraduate courses.', scope: 'department', departmentId: 'dept_cs', facultyMemberId: '', kpiId: 'kpi_admin_hrs', targetValue: 100, currentValue: 82, periodType: 'semester', periodKey: currentSemester, status: 'active' },
    { id: 'goal_2', title: 'Increase Research Hours per Faculty', description: 'Target 30+ hours monthly on peer-reviewed manuscripts and grants.', scope: 'department', departmentId: 'dept_cs', facultyMemberId: '', kpiId: 'kpi_research_hrs', targetValue: 30, currentValue: 26, periodType: 'month', periodKey: currentMonth, status: 'active' },
    { id: 'goal_3', title: 'CAD & Robotics Lab Modernization', description: 'Document lab hours and safety inspections for MECH labs.', scope: 'department', departmentId: 'dept_me', facultyMemberId: '', kpiId: 'kpi_teaching_hrs', targetValue: 45, currentValue: 41, periodType: 'semester', periodKey: currentSemester, status: 'active' },
    { id: 'goal_4', title: 'Annual Case Study Repository', description: 'Publish 12 institutional business cases across the academic year.', scope: 'department', departmentId: 'dept_ba', facultyMemberId: '', kpiId: 'kpi_research_hrs', targetValue: 12, currentValue: 12, periodType: 'session', periodKey: currentSession, status: 'achieved' },
    { id: 'goal_5', title: 'Graduate Thesis Advising Target', description: 'Weekly mentorship hours with final-year project teams.', scope: 'faculty', departmentId: 'dept_cs', facultyMemberId: 'fac_cs_2', kpiId: 'kpi_research_hrs', targetValue: 24, currentValue: 20, periodType: 'month', periodKey: currentMonth, status: 'active' },
    { id: 'goal_6', title: 'Thermodynamics Student Engagement', description: 'Maintain average lecture attendance above 50 students per section.', scope: 'faculty', departmentId: 'dept_me', facultyMemberId: 'fac_me_2', kpiId: 'kpi_lectures', targetValue: 16, currentValue: 10, periodType: 'month', periodKey: currentMonth, status: 'at_risk' },
  ];

  // Build realistic work logs across the current month, previous month, and prior semester
  const logSpecs: Array<{
    facIdx: number;
    dayOffset: number;
    catId: string;
    hours: number;
    title: string;
    desc: string;
    semester: string;
    course?: string;
    subject?: string;
    batch?: string;
    mode?: string;
    students?: number;
    adminRef?: string;
    status: 'approved' | 'submitted';
  }> = [
    // CSE - Dr. Rohan Kulkarni (strong month & semester performer)
    { facIdx: 1, dayOffset: 0, catId: 'cat_teaching', hours: 3, title: 'Distributed Systems Lecture', desc: 'Covered Raft consensus protocol and leader election walkthrough.', semester: currentSemester, course: 'CS-402', subject: 'Distributed Consensus', batch: 'BTech Sem 7 - A', mode: 'In-Person', students: 62, status: 'submitted' },
    { facIdx: 1, dayOffset: -1, catId: 'cat_research', hours: 4.5, title: 'Edge Scheduling Manuscript', desc: 'Drafted evaluation section and benchmark plots for IEEE TPDS submission.', semester: currentSemester, status: 'submitted' },
    { facIdx: 1, dayOffset: -2, catId: 'cat_teaching', hours: 3, title: 'Cloud Computing Lab', desc: 'Guided container orchestration lab and graded deployment checkpoints.', semester: currentSemester, course: 'CS-412L', subject: 'Kubernetes Lab', batch: 'BTech Sem 7 - B', mode: 'Lab', students: 34, status: 'submitted' },
    { facIdx: 1, dayOffset: -4, catId: 'cat_admin', hours: 2.5, title: 'Curriculum Board Review', desc: 'Finalized elective prerequisites for Spring 2027 timetable.', semester: currentSemester, adminRef: 'Curriculum Committee', status: 'approved' },
    { facIdx: 1, dayOffset: -6, catId: 'cat_research', hours: 5, title: 'NSF Grant Proposal Revision', desc: 'Updated budget justification and milestone Gantt chart.', semester: currentSemester, status: 'approved' },
    { facIdx: 1, dayOffset: -8, catId: 'cat_teaching', hours: 4, title: 'Operating Systems Seminar', desc: 'Deep dive into virtual memory paging and Linux page cache.', semester: currentSemester, course: 'CS-301', subject: 'Virtual Memory', batch: 'BTech Sem 5 - A', mode: 'In-Person', students: 58, status: 'approved' },
    { facIdx: 1, dayOffset: -11, catId: 'cat_mentorship', hours: 3, title: 'Honors Capstone Advising', desc: 'Met with 4 thesis teams on experiment design and datasets.', semester: currentSemester, status: 'approved' },
    { facIdx: 1, dayOffset: -14, catId: 'cat_teaching', hours: 6, title: 'Distributed Systems Workshop', desc: 'Two-part practical session on fault-tolerant RPC services.', semester: currentSemester, course: 'CS-402', subject: 'Fault-Tolerant RPC', batch: 'BTech Sem 7 - A', mode: 'Hybrid', students: 60, status: 'approved' },
    { facIdx: 1, dayOffset: -35, catId: 'cat_research', hours: 8, title: 'ACM Conference Paper Drafting', desc: 'Completed related work synthesis and reproducible artifact script.', semester: currentSemester, status: 'approved' },
    { facIdx: 1, dayOffset: -38, catId: 'cat_teaching', hours: 7, title: 'Algorithms Foundations Block', desc: 'Dynamic programming and graph flow lectures.', semester: currentSemester, course: 'CS-204', subject: 'Graph Flows', batch: 'BTech Sem 3 - A', mode: 'In-Person', students: 71, status: 'approved' },
    { facIdx: 1, dayOffset: -95, catId: 'cat_teaching', hours: 8, title: 'Spring Systems Capstone Jury', desc: 'Evaluated final architecture demos and system benchmarks.', semester: prevSemester, course: 'CS-499', subject: 'Capstone Review', batch: 'BTech Final', mode: 'In-Person', students: 48, status: 'approved' },

    // CSE - Dr. Ananya Rao (Dept Head - strong session & leadership)
    { facIdx: 0, dayOffset: -1, catId: 'cat_admin', hours: 3.5, title: 'Department Accreditation Audit', desc: 'Reviewed course attainment spreadsheets for ABET documentation.', semester: currentSemester, adminRef: 'ABET Taskforce', status: 'approved' },
    { facIdx: 0, dayOffset: -3, catId: 'cat_teaching', hours: 3, title: 'Machine Learning Theory', desc: 'Kernel methods, dual optimization, and regularization proofs.', semester: currentSemester, course: 'CS-504', subject: 'Kernel Methods', batch: 'MTech AI', mode: 'In-Person', students: 28, status: 'approved' },
    { facIdx: 0, dayOffset: -5, catId: 'cat_research', hours: 4, title: 'PhD Dissertation Feedback', desc: 'Annotated two chapters on federated learning privacy bounds.', semester: currentSemester, status: 'approved' },
    { facIdx: 0, dayOffset: -9, catId: 'cat_accreditation', hours: 3, title: 'Program Outcome Mapping', desc: 'Calibrated PO attainment rubric across core CSE labs.', semester: currentSemester, adminRef: 'Quality Assurance Cell', status: 'approved' },
    { facIdx: 0, dayOffset: -34, catId: 'cat_teaching', hours: 6, title: 'Deep Learning Seminar', desc: 'Attention mechanisms and scaling laws review.', semester: currentSemester, course: 'CS-508', subject: 'Attention Architecture', batch: 'MTech AI', mode: 'Hybrid', students: 32, status: 'approved' },
    { facIdx: 0, dayOffset: -90, catId: 'cat_research', hours: 9, title: 'ICML Review Cycle & Keynote', desc: 'Completed 5 peer reviews and prepared department symposium keynote.', semester: prevSemester, status: 'approved' },

    // CSE - Ms. Elena Alvarez
    { facIdx: 2, dayOffset: 0, catId: 'cat_teaching', hours: 2.5, title: 'Database Systems Lecture', desc: 'B+ trees, indexing strategies, and query plan costs.', semester: currentSemester, course: 'CS-206', subject: 'Indexing & B+ Trees', batch: 'BTech Sem 4 - B', mode: 'In-Person', students: 54, status: 'submitted' },
    { facIdx: 2, dayOffset: -4, catId: 'cat_research', hours: 3, title: 'Survey Paper Literature Review', desc: 'Catalogued 22 recent papers on temporal graph databases.', semester: currentSemester, status: 'approved' },
    { facIdx: 2, dayOffset: -7, catId: 'cat_teaching', hours: 4, title: 'SQL Optimization Lab', desc: 'Guided students through EXPLAIN ANALYZE exercises.', semester: currentSemester, course: 'CS-206L', subject: 'Query Plans Lab', batch: 'BTech Sem 4 - B', mode: 'Lab', students: 30, status: 'approved' },
    { facIdx: 2, dayOffset: -12, catId: 'cat_mentorship', hours: 2, title: 'First-Year Advising Hours', desc: 'Discussed course planning and study schedules with advisees.', semester: currentSemester, status: 'approved' },
    { facIdx: 2, dayOffset: -36, catId: 'cat_teaching', hours: 5, title: 'Software Engineering Studio', desc: 'Sprint planning and code review practices.', semester: currentSemester, course: 'CS-310', subject: 'Agile Delivery', batch: 'BTech Sem 5 - B', mode: 'In-Person', students: 51, status: 'approved' },

    // MECH - Dr. Farah Haddad (strong month performer in MECH)
    { facIdx: 5, dayOffset: 0, catId: 'cat_teaching', hours: 3, title: 'Heat Transfer Lecture', desc: 'Convection correlations and boundary layer calculations.', semester: currentSemester, course: 'ME-305', subject: 'Forced Convection', batch: 'BTech ME - A', mode: 'In-Person', students: 56, status: 'submitted' },
    { facIdx: 5, dayOffset: -1, catId: 'cat_research', hours: 4, title: 'Solar Thermal Rig Calibration', desc: 'Logged sensor baseline curves and thermal efficiency runs.', semester: currentSemester, status: 'submitted' },
    { facIdx: 5, dayOffset: -3, catId: 'cat_teaching', hours: 4, title: 'CFD Simulation Lab', desc: 'Airfoil mesh refinement and convergence checks.', semester: currentSemester, course: 'ME-315L', subject: 'Turbulence Modeling', batch: 'BTech ME - B', mode: 'Lab', students: 28, status: 'approved' },
    { facIdx: 5, dayOffset: -6, catId: 'cat_admin', hours: 2, title: 'Lab Safety Committee', desc: 'Audited pressure vessel logs and PPE inventory.', semester: currentSemester, adminRef: 'Safety & Labs Board', status: 'approved' },
    { facIdx: 5, dayOffset: -10, catId: 'cat_research', hours: 5, title: 'Energy Journal Revisions', desc: 'Responded to reviewer comments on phase-change materials.', semester: currentSemester, status: 'approved' },
    { facIdx: 5, dayOffset: -33, catId: 'cat_teaching', hours: 6, title: 'Thermodynamics Core Review', desc: 'Entropy balance and Rankine cycle problem session.', semester: currentSemester, course: 'ME-201', subject: 'Power Cycles', batch: 'BTech ME - A', mode: 'In-Person', students: 64, status: 'approved' },

    // MECH - Prof. Vikram Desai (Dept Head)
    { facIdx: 3, dayOffset: -2, catId: 'cat_admin', hours: 3, title: 'Industry Advisory Briefing', desc: 'Prepared equipment sponsorship deck for manufacturing partners.', semester: currentSemester, adminRef: 'Industry Relations', status: 'approved' },
    { facIdx: 3, dayOffset: -5, catId: 'cat_teaching', hours: 3.5, title: 'Robotics Kinematics', desc: 'Inverse kinematics derivations for 6-DOF manipulators.', semester: currentSemester, course: 'ME-408', subject: 'Inverse Kinematics', batch: 'BTech ME - Final', mode: 'Hybrid', students: 42, status: 'approved' },
    { facIdx: 3, dayOffset: -8, catId: 'cat_accreditation', hours: 2.5, title: 'Equipment Utilization Audit', desc: 'Compiled annual CNC and robotics lab usage summary.', semester: currentSemester, adminRef: 'NAAC Criterion 4', status: 'approved' },
    { facIdx: 3, dayOffset: -37, catId: 'cat_research', hours: 7, title: 'Additive Manufacturing Paper', desc: 'Reviewed tensile test results for sintered titanium samples.', semester: currentSemester, status: 'approved' },
    { facIdx: 3, dayOffset: -94, catId: 'cat_teaching', hours: 6, title: 'Automation Capstone Review', desc: 'Chaired industrial robotics project defense.', semester: prevSemester, course: 'ME-499', subject: 'Capstone Defense', batch: 'BTech ME - Final', mode: 'In-Person', students: 38, status: 'approved' },

    // MECH - Dr. Marcus Lin
    { facIdx: 4, dayOffset: -1, catId: 'cat_teaching', hours: 2, title: 'Fluid Mechanics Tutorial', desc: 'Worked through Navier-Stokes simplifications and pipe losses.', semester: currentSemester, course: 'ME-204', subject: 'Pipe Flow Losses', batch: 'BTech ME - B', mode: 'In-Person', students: 49, status: 'submitted' },
    { facIdx: 4, dayOffset: -7, catId: 'cat_research', hours: 3.5, title: 'Wind Tunnel Test Matrix', desc: 'Drafted instrumentation plan for undergraduate research team.', semester: currentSemester, status: 'approved' },
    { facIdx: 4, dayOffset: -13, catId: 'cat_admin', hours: 2, title: 'Exam Timetable Coordination', desc: 'Balanced invigilation roster across engineering blocks.', semester: currentSemester, adminRef: 'Examination Cell', status: 'approved' },

    // BUS - Dr. Claire Bennett (Dept Head - strong overall)
    { facIdx: 6, dayOffset: 0, catId: 'cat_teaching', hours: 3, title: 'Corporate Strategy Case', desc: 'Facilitated Harvard case discussion on global supply resilience.', semester: currentSemester, course: 'BA-501', subject: 'Supply Chain Strategy', batch: 'MBA Year 2', mode: 'In-Person', students: 46, status: 'submitted' },
    { facIdx: 6, dayOffset: -2, catId: 'cat_research', hours: 4, title: 'ESG Disclosure Study', desc: 'Ran panel regression robustness checks on 2019-2025 filings.', semester: currentSemester, status: 'submitted' },
    { facIdx: 6, dayOffset: -5, catId: 'cat_admin', hours: 3, title: 'Dean Council Governance', desc: 'Presented retention analytics and scholarship allocations.', semester: currentSemester, adminRef: 'Academic Council', status: 'approved' },
    { facIdx: 6, dayOffset: -9, catId: 'cat_teaching', hours: 4, title: 'Executive Leadership Module', desc: 'Stakeholder negotiation simulation and debrief.', semester: currentSemester, course: 'BA-512', subject: 'Negotiation Lab', batch: 'EMBA Cohort', mode: 'Hybrid', students: 31, status: 'approved' },
    { facIdx: 6, dayOffset: -34, catId: 'cat_research', hours: 6, title: 'Working Paper Finalization', desc: 'Prepared SSRN preprint and replication appendix.', semester: currentSemester, status: 'approved' },
    { facIdx: 6, dayOffset: -92, catId: 'cat_research', hours: 8, title: 'Annual Economic Outlook Report', desc: 'Lead author for regional manufacturing sentiment brief.', semester: prevSemester, status: 'approved' },

    // BUS - Prof. David Okafor
    { facIdx: 7, dayOffset: -1, catId: 'cat_teaching', hours: 3, title: 'Quantitative Finance', desc: 'Option pricing trees and delta-hedging exercises.', semester: currentSemester, course: 'BA-404', subject: 'Binomial Pricing', batch: 'MBA Year 1', mode: 'In-Person', students: 52, status: 'submitted' },
    { facIdx: 7, dayOffset: -4, catId: 'cat_research', hours: 3.5, title: 'Fixed Income Liquidity Note', desc: 'Updated yield curve dataset and bond duration tables.', semester: currentSemester, status: 'approved' },
    { facIdx: 7, dayOffset: -8, catId: 'cat_mentorship', hours: 2.5, title: 'Case Competition Coaching', desc: 'Reviewed financial models with finalist student team.', semester: currentSemester, status: 'approved' },
    { facIdx: 7, dayOffset: -36, catId: 'cat_teaching', hours: 5, title: 'Portfolio Management Workshop', desc: 'Risk parity allocation and backtesting review.', semester: currentSemester, course: 'BA-418', subject: 'Risk Parity', batch: 'MBA Year 2', mode: 'Online', students: 44, status: 'approved' },

    // BUS - Dr. Meera Nair
    { facIdx: 8, dayOffset: -3, catId: 'cat_teaching', hours: 3, title: 'Operations Analytics', desc: 'Linear programming formulations for warehouse routing.', semester: currentSemester, course: 'BA-306', subject: 'Network Optimization', batch: 'BBA Sem 5', mode: 'In-Person', students: 60, status: 'approved' },
    { facIdx: 8, dayOffset: -6, catId: 'cat_accreditation', hours: 2.5, title: 'AACSB Assurance of Learning', desc: 'Aggregated rubric scores from quantitative core exams.', semester: currentSemester, adminRef: 'AoL Committee', status: 'approved' },
    { facIdx: 8, dayOffset: -11, catId: 'cat_research', hours: 4, title: 'Retail Demand Forecasting', desc: 'Evaluated hierarchical smoothing error metrics.', semester: currentSemester, status: 'approved' },
  ];

  const now = serverTimestamp();

  // Batch 1: Parent/catalog docs (settings, departments, categories, kpis)
  // Committed first so Firestore exists() checks pass for dependent docs in Batch 2.
  const batch1 = writeBatch(db);

  batch1.set(doc(db, 'settings', 'academic_config'), {
    institutionName: 'Alderbridge Institute of Technology',
    currentSession,
    currentSemester,
    availableSessions: ['2026-27', '2025-26'],
    availableSemesters: [currentSemester, prevSemester, 'Spring 2027'],
    editWindowDays: 2,
    seeded: true,
    updatedAt: now,
  });

  for (const d of departments) {
    batch1.set(doc(db, 'departments', d.id), {
      name: d.name,
      code: d.code,
      description: d.description,
      headEmail: d.headEmail,
      headName: d.headName,
      headUid: '',
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const c of categories) {
    batch1.set(doc(db, 'categories', c.id), {
      name: c.name,
      code: c.code,
      color: c.color,
      isSystem: c.isSystem,
      requiresLectureDetails: c.requiresLectureDetails,
      requiresAdminDetails: c.requiresAdminDetails,
      description: c.description,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const k of kpis) {
    batch1.set(doc(db, 'kpis', k.id), {
      name: k.name,
      description: k.description,
      categoryId: k.categoryId,
      unit: k.unit,
      monthlyTarget: k.monthlyTarget,
      weight: k.weight,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_catalog');
  }

  // Batch 2: Dependent docs (facultyMembers, goals, workLogs)
  const batch2 = writeBatch(db);

  for (const f of faculty) {
    batch2.set(doc(db, 'facultyMembers', f.id), {
      name: f.name,
      email: f.email,
      employeeId: f.employeeId,
      designation: f.designation,
      departmentId: f.departmentId,
      role: f.role,
      linkedUid: '',
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const g of goals) {
    batch2.set(doc(db, 'goals', g.id), {
      title: g.title,
      description: g.description,
      scope: g.scope,
      departmentId: g.departmentId,
      facultyMemberId: g.facultyMemberId,
      kpiId: g.kpiId,
      targetValue: g.targetValue,
      currentValue: g.currentValue,
      periodType: g.periodType,
      periodKey: g.periodKey,
      status: g.status,
      createdByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  const catLookup = new Map(categories.map((c) => [c.id, c]));

  logSpecs.forEach((spec, idx) => {
    const member = faculty[spec.facIdx];
    const cat = catLookup.get(spec.catId)!;
    const entryDate = addDays(today, spec.dayOffset);
    const id = `log_seed_${idx + 1}`;
    batch2.set(doc(db, 'workLogs', id), {
      facultyMemberId: member.id,
      facultyName: member.name,
      ownerUid: adminUid,
      departmentId: member.departmentId,
      categoryId: cat.id,
      categoryName: cat.name,
      kpiId: cat.id === 'cat_teaching' ? 'kpi_teaching_hrs' : cat.id === 'cat_research' ? 'kpi_research_hrs' : 'kpi_admin_hrs',
      entryDate,
      entryTimestamp: dateStrToTimestamp(entryDate),
      hours: spec.hours,
      title: spec.title,
      description: spec.desc,
      semester: spec.semester,
      session: currentSession,
      lectureCourseCode: spec.course || '',
      lectureSubject: spec.subject || '',
      lectureBatch: spec.batch || '',
      lectureMode: spec.mode || '',
      lectureStudents: spec.students ?? 0,
      adminReference: spec.adminRef || '',
      status: spec.status,
      reviewerRemarks: spec.status === 'approved' ? 'Verified and aligned with departmental plan.' : '',
      reviewedByUid: spec.status === 'approved' ? adminUid : '',
      createdAt: now,
      updatedAt: now,
    });
  });

  try {
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_records');
  }
}
