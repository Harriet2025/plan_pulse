// Sample data for the home page screenshots: one made-up person (Ama, a final-year student who is starting a catering
// business) part-way through a normal week. Dates are counted from "today", which the screenshot page fixes
// (see vite.config.mjs), so the pictures always look the same.

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
const at = (n, h = 9) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString(); };

let tid = 100;
const steps = (list) => list.map(([text, done, estimate = null, extra = {}]) => ({ id: ++tid, text, done, estimate, doneAt: done ? at(-2) : null,
  stage: 'TODO', priority: null, due: null, milestone: false, parentId: null, ...extra }));
// A project's tasks: [text, done, { stage, priority, due, milestone, sub: [[text, done], ...] }]; subtasks follow their main task
const tasks = (list) => list.flatMap(([text, done, f = {}]) => {
  const { sub = [], ...extra } = f;
  const [main] = steps([[text, done, null, extra]]);
  return [main, ...steps(sub.map(([t, d]) => [t, d, null, { parentId: main.id }]))];
});
const goal = (id, f) => ({ id, kind: 'goal', priority: 'MEDIUM', quote: null, status: 'ACTIVE', focus_week: null, shared_with: [], best_tier_rank: 0,
  completed_at: null, created_at: at(-20), updated_at: at(-1), due_date: null, ...f });

// Money: six months of entries for Ama, counted back from today's month. m(-1, 25) is the 25th of last month.
function money() {
  const now = new Date();
  const m = (back, d) => iso(new Date(now.getFullYear(), now.getMonth() + back, d, 12));
  const todayDate = now.getDate();
  let id = 500;
  const tx = [];
  const add = (kind, amount, date, f = {}) => tx.push({ id: ++id, kind, amount, date, accountId: 2, toAccountId: null, savingsId: null, category: null, note: null, createdAt: date, ...f });
  for (let back = -5; back <= 0; back += 1) {
    const only = (d) => back < 0 || d <= todayDate;   // nothing after today in this month
    const k = back + 6;   // 1 .. 6, so the months differ a little
    if (only(1)) add('INCOME', 600, m(back, 1), { category: 'Allowance', note: 'From Mum' });
    if (only(3)) add('INCOME', 350 + k * 120, m(back, 3), { category: 'Business sales', note: 'Catering orders' });
    if (only(2)) add('EXPENSE', 120 + k * 6, m(back, 2), { category: 'Food', accountId: 1, note: 'Market: rice, oil, tomatoes' });
    if (only(4)) add('EXPENSE', 60, m(back, 4), { category: 'Airtime & data', note: 'Monthly data bundle' });
    if (only(5)) add('EXPENSE', 45 + k * 4, m(back, 5), { category: 'Transport', accountId: 1, note: 'Trotro and Uber' });
    if (only(6)) add('EXPENSE', 90, m(back, 6), { category: 'Tithe & offering', accountId: 1 });
    if (only(7)) add('TRANSFER', 500, m(back, 7), { accountId: 2, toAccountId: 1, note: 'Cash out for the week' });
    if (only(8)) add('SAVE', 250, m(back, 8), { savingsId: 1, note: 'Laptop fund' });
    if (only(9)) add('EXPENSE', 85 + k * 10, m(back, 9), { category: 'Food', note: 'Ingredients for orders' });
    if (only(10)) add('EXPENSE', 40, m(back, 10), { category: 'Fun', accountId: 1, note: 'Movie with Efua' });
    if (only(15)) add('EXPENSE', 150, m(back, 15), { category: 'Family support', note: 'For Kwame\'s school books' });
    if (only(18)) add('EXPENSE', 70 + k * 8, m(back, 18), { category: 'Food', accountId: 1 });
    if (only(20)) add('EXPENSE', 55, m(back, 20), { category: 'Transport', accountId: 1 });
    if (only(22)) add('SAVE', 100, m(back, 22), { savingsId: 2, accountId: 3 });
    if (only(25)) add('EXPENSE', 120, m(back, 25), { category: 'Shopping', note: 'Aprons and containers' });
  }
  add('UNSAVE', 100, m(-2, 26), { savingsId: 2, accountId: 3, note: 'Doctor\'s visit' });
  add('EXPENSE', 100, m(-2, 26), { category: 'Health', accountId: 3, note: 'Doctor\'s visit' });
  add('EXPENSE', 35, m(0, 11), { category: 'Food', accountId: 1, note: 'Waakye and drinks' });
  return {
    ready: true,
    currency: 'GHS',
    accounts: [
      { id: 1, name: 'Cash', kind: 'CASH', opening: 120, archived: false, createdAt: m(-5, 1) },
      { id: 2, name: 'MoMo', kind: 'MOBILE', opening: 450, archived: false, createdAt: m(-5, 1) },
      { id: 3, name: 'Savings account', kind: 'BANK', opening: 1500, archived: false, createdAt: m(-5, 1) },
    ],
    savings: [
      { id: 1, name: 'New laptop', target: 2000, targetDate: day(19), goalId: 4, icon: '💻', archived: false, createdAt: m(-5, 1) },
      { id: 2, name: 'Emergency fund', target: 3000, targetDate: null, goalId: null, icon: '☂️', archived: false, createdAt: m(-5, 1) },
    ],
    tx,
    budgets: [
      { id: 1, category: 'Food', limit: 500 },
      { id: 2, category: 'Transport', limit: 150 },
      { id: 3, category: 'Airtime & data', limit: 80 },
      { id: 4, category: 'Fun', limit: 60 },
    ],
  };
}

// Content planner: Ama's catering page. c(title, stage, platform, format, dayOffset, extra)
function content() {
  let id = 900;
  const c = (title, stage, platform, format, offset, f = {}) => ({
    id: ++id, title, stage, platform, format, date: offset === null ? null : day(offset), time: null, pillar: null, script: '', caption: '', hashtags: '',
    notes: '', link: null, goalId: null, postedOn: stage === 'POSTED' && offset !== null ? day(offset) : null,
    views: null, likes: null, comments: null, shares: null, saves: null, createdAt: at(-30), updatedAt: at(-1), ...f,
  });
  const r = (views, likes, comments, shares, saves) => ({ views, likes, comments, shares, saves });
  return [
    c('Jollof for 20 people, start to finish', 'READY', 'TIKTOK', 'VIDEO', 0, { time: '20:00', pillar: 'Recipes', goalId: 2,
      script: 'Hook: "This pot feeds 20 people and costs less than you think."\nShow the rice, tomatoes and pepper.\nCut to the smoky bottom.\nCall to action: order for your party on WhatsApp.',
      caption: 'Party jollof for 20, the smoky way 🔥 Orders open for December.', hashtags: '#jollof #accrafood #ghanafood #partyjollof' }),
    c('Menu prices for December', 'MAKING', 'INSTAGRAM', 'CAROUSEL', 1, { pillar: 'Offers', goalId: 2, notes: 'Use the new photos from Saturday.' }),
    c('A day of cooking for a wedding', 'SCRIPT', 'YOUTUBE', 'VIDEO', 3, { pillar: 'Day in my life', script: 'Open at 4am in the kitchen.\nMarket run.\nThe team arrives.\nService at the venue.' }),
    c('Answering your questions about small chops', 'SCRIPT', 'INSTAGRAM', 'REEL', 4, { pillar: 'Questions & answers' }),
    c('Customer story: Efua\'s graduation party', 'MAKING', 'FACEBOOK', 'POST', 6, { pillar: 'Customer stories' }),
    c('Why we never reuse frying oil', 'READY', 'INSTAGRAM', 'REEL', -1, { pillar: 'Behind the scenes', time: '19:00' }),
    c('Shito: the family recipe', 'IDEA', 'TIKTOK', 'VIDEO', null, { pillar: 'Recipes' }),
    c('How I price a catering order', 'IDEA', 'LINKEDIN', 'POST', null, { pillar: 'Tips' }),
    c('Packing 50 lunch boxes in an hour', 'IDEA', 'INSTAGRAM', 'REEL', null),
    c('Taste test with my lecturers', 'IDEA', 'TIKTOK', 'VIDEO', null),
    c('Waakye vs jollof: you decide', 'POSTED', 'TIKTOK', 'VIDEO', -2, { pillar: 'Questions & answers', ...r(12400, 1310, 220, 140, 95) }),
    c('Behind the scenes: Saturday market run', 'POSTED', 'INSTAGRAM', 'REEL', -5, { pillar: 'Behind the scenes', ...r(3200, 260, 31, 22, 40) }),
    c('First order of the month 🎉', 'POSTED', 'INSTAGRAM', 'POST', -9, { pillar: 'Customer stories', ...r(980, 120, 18, 3, 6) }),
    c('Small chops platter in 60 seconds', 'POSTED', 'TIKTOK', 'VIDEO', -12, { pillar: 'Recipes', ...r(8700, 760, 85, 110, 210) }),
    c('Our December menu is coming', 'POSTED', 'WHATSAPP', 'STORY', -16, { pillar: 'Offers' }),
    c('How to keep jollof from burning', 'POSTED', 'YOUTUBE', 'SHORT', -20, { pillar: 'Tips', ...r(5400, 410, 60, 35, 120) }),
    c('Meet the team', 'POSTED', 'INSTAGRAM', 'CAROUSEL', -26, { pillar: 'Behind the scenes', ...r(1500, 190, 25, 6, 12) }),
    c('Kelewele for a rainy day', 'POSTED', 'TIKTOK', 'VIDEO', -33, { pillar: 'Recipes', ...r(6100, 520, 48, 60, 150) }),
    c('Thank you for 1,000 followers', 'POSTED', 'INSTAGRAM', 'POST', -40, { ...r(2100, 300, 70, 8, 4) }),
    c('Plating like a restaurant at home', 'POSTED', 'INSTAGRAM', 'REEL', -47, { pillar: 'Tips', ...r(4300, 390, 40, 30, 160) }),
  ];
}

// Your own databases: a reading list (shown as a board), catering clients and this semester's courses.
function databases() {
  const opt = (id, name, color) => ({ id, name, color });
  const stamp = (o) => `${day(o)}T10:00:00Z`;
  const dbs = [
    { id: 1, name: 'Reading list', icon: '📚', description: 'Books for this year. Two a month.', position: 1, createdAt: stamp(-60), updatedAt: stamp(0),
      properties: [
        { id: 'pa', name: 'Author', type: 'text' },
        { id: 'ps', name: 'Status', type: 'select', options: [opt('o1', 'To read', 'gray'), opt('o2', 'Reading', 'blue'), opt('o3', 'Finished', 'green')] },
        { id: 'pr', name: 'Rating', type: 'rating' },
        { id: 'pf', name: 'Finished on', type: 'date' },
        { id: 'pg', name: 'Genre', type: 'multi', options: [opt('g1', 'Faith', 'purple'), opt('g2', 'Business', 'orange'), opt('g3', 'Novel', 'pink'), opt('g4', 'Self-help', 'yellow')] },
      ],
      views: { view: 'board', groupBy: 'ps' } },
    { id: 2, name: 'Catering clients', icon: '🤝', description: 'Who ordered, what they spent, when to call back.', position: 2, createdAt: stamp(-90), updatedAt: stamp(-1),
      properties: [
        { id: 'cp', name: 'Phone', type: 'text' },
        { id: 'cs', name: 'Status', type: 'select', options: [opt('s1', 'Lead', 'gray'), opt('s2', 'Customer', 'green'), opt('s3', 'Repeat', 'purple')] },
        { id: 'ce', name: 'Event', type: 'text' },
        { id: 'cm', name: 'Spent (GH₵)', type: 'number' },
        { id: 'cc', name: 'Call back on', type: 'date' },
        { id: 'cd', name: 'Deposit paid', type: 'checkbox' },
      ],
      views: { view: 'table', sort: { prop: 'cm', dir: 'desc' } } },
    { id: 3, name: 'Semester courses', icon: '🎓', description: '', position: 3, createdAt: stamp(-70), updatedAt: stamp(-3),
      properties: [
        { id: 'kc', name: 'Code', type: 'text' },
        { id: 'ks', name: 'Status', type: 'select', options: [opt('k1', 'Not started', 'gray'), opt('k2', 'In progress', 'blue'), opt('k3', 'Done', 'green')] },
        { id: 'kd', name: 'Exam', type: 'date' },
        { id: 'kr', name: 'Credits', type: 'number' },
      ],
      views: { view: 'table' } },
  ];
  let id = 7000;
  const row = (dbId, title, cells, notes = '') => ({ id: ++id, dbId, title, cells, notes, position: id - 7000, createdAt: stamp(-30), updatedAt: stamp(-1) });
  const rows = [
    row(1, 'Atomic Habits', { pa: 'James Clear', ps: 'o3', pr: 5, pf: day(-40), pg: ['g4'] }, 'Small habits, every day. Two-minute rule.'),
    row(1, 'The Purpose Driven Life', { pa: 'Rick Warren', ps: 'o2', pg: ['g1'] }),
    row(1, 'Things Fall Apart', { pa: 'Chinua Achebe', ps: 'o3', pr: 4, pf: day(-12), pg: ['g3'] }),
    row(1, 'Rich Dad Poor Dad', { pa: 'Robert Kiyosaki', ps: 'o2', pg: ['g2'] }),
    row(1, 'Americanah', { pa: 'Chimamanda Ngozi Adichie', ps: 'o1', pg: ['g3'] }),
    row(1, 'Deep Work', { pa: 'Cal Newport', ps: 'o1', pg: ['g2', 'g4'] }),
    row(1, 'The Alchemist', { pa: 'Paulo Coelho', ps: 'o3', pr: 4, pf: day(-70), pg: ['g3'] }),
    row(2, 'Mrs Owusu', { cp: '024 000 0101', cs: 's3', ce: 'Naming ceremony, 60 guests', cm: 4200, cc: day(9), cd: true }),
    row(2, 'Grace Chapel youth', { cp: '020 000 0202', cs: 's2', ce: 'Youth camp, 3 days', cm: 6800, cc: day(30), cd: true }),
    row(2, 'Kwame & Abena', { cp: '055 000 0303', cs: 's1', ce: 'Wedding, March', cc: day(2) }, 'Wants a tasting first. Jollof, waakye, kelewele.'),
    row(2, 'Brightway Ltd', { cp: '030 000 0404', cs: 's2', ce: 'Office lunch, monthly', cm: 2500, cc: day(-1), cd: false }),
    row(2, 'Auntie Efua', { cp: '024 000 0505', cs: 's3', ce: 'Birthday, 25 guests', cm: 1800, cd: true }),
    row(3, 'Financial Accounting', { kc: 'ACC 301', ks: 'k2', kd: day(19), kr: 3 }),
    row(3, 'Business Law', { kc: 'LAW 305', ks: 'k2', kd: day(22), kr: 3 }),
    row(3, 'Research Methods', { kc: 'RES 300', ks: 'k3', kd: day(15), kr: 2 }),
    row(3, 'Marketing', { kc: 'MKT 302', ks: 'k1', kd: day(26), kr: 3 }),
  ];
  return { dbs, rows };
}

export function sample() {
  const today = day(0);
  // Wednesday in the week the page shows: Monday is -2
  const goals = [
    goal(1, { title: 'Pass my final exams with a First Class', category_id: 1, priority: 'HIGH', timeframe: 'MONTHLY', due_date: day(19),
      quote: 'Whatever you do, work at it with all your heart.', shared_with: [7],
      sub_plans: steps([['Finish revision notes for Financial Accounting', true, 120], ['Do three past papers under timed conditions', true, 180],
        ['Group study with Kofi on Cost Accounting', true, 90], ['Revise Statistics, chapters 4 to 6', false, 90], ['Sit a full mock exam on Saturday', false, 180],
        ['Meet Dr. Owusu about the project chapter', false, 30]]) }),
    goal(2, { title: 'Launch my catering side business', category_id: 2, priority: 'HIGH', timeframe: 'YEARLY', due_date: day(45),
      sub_plans: steps([['Register the business name', true, 60], ['Write the menu and set prices', true, 120], ['Photograph ten dishes for the page', false, 120],
        ['Open the Instagram and WhatsApp business pages', false, 45], ['Cook for a tasting with 8 friends', false, 240], ['Get the first five paying orders', false, null]]) }),
    goal(3, { title: 'Run 5 km without stopping', category_id: 10, timeframe: 'WEEKLY', due_date: day(4),
      sub_plans: steps([['Monday: 3 km easy run', true, 30], ['Wednesday: intervals, 6 × 400 m', true, 35], ['Friday: 4 km steady', false, 40], ['Sunday: the 5 km', false, 40]]) }),
    goal(4, { title: 'Save GH₵ 2,000 for a new laptop', category_id: 12, timeframe: 'MONTHLY', due_date: day(19),
      sub_plans: steps([['Put GH₵ 500 aside from the first catering order', true, 10], ['Cancel two subscriptions I do not use', true, 15], ['Sell my old phone', false, 30], ['Put GH₵ 500 aside every Friday', false, 10]]) }),
    goal(5, { title: 'Read two books this month', category_id: 8, timeframe: 'MONTHLY', due_date: day(19), priority: 'LOW',
      sub_plans: steps([['Finish "Atomic Habits"', true, null], ['Start "The Psychology of Money"', false, null], ['Read 20 pages every night', false, 30]]) }),
    goal(6, { title: 'Lead the youth choir rehearsal', category_id: 3, timeframe: 'WEEKLY', due_date: day(3), priority: 'MEDIUM',
      sub_plans: steps([['Pick the three songs for Sunday', true, 20], ['Share the parts on the group chat', true, 10], ['Run Friday rehearsal', false, 90]]) }),
    goal(9, { title: 'Finish the 30-day Bible reading plan', category_id: 3, timeframe: 'MONTHLY', status: 'COMPLETED', completed_at: at(-6), best_tier_rank: 3,
      sub_plans: steps([['Days 1 to 10', true], ['Days 11 to 20', true], ['Days 21 to 30', true]]) }),
    // Projects (kind 'project'): the board, list and milestones in the screenshots
    goal(10, { kind: 'project', title: 'Final year project: mobile money and small traders', category_id: 1, priority: 'HIGH', timeframe: 'YEARLY', due_date: day(52),
      quote: 'Graduate on time with work I am proud of.',
      sub_plans: tasks([
        ['Agree the topic with Dr. Owusu', true, { milestone: true, due: day(-20) }],
        ['Write the proposal', true, { due: day(-9), sub: [['Background and aims', true], ['Method', true]] }],
        ['Proposal approved', true, { milestone: true, due: day(-6) }],
        ['Read and summarise 10 sources', false, { stage: 'DOING', priority: 'HIGH', due: day(2), sub: [['Find 5 journal articles', true], ['Summarise the World Bank report', true], ['Summarise 3 local studies', false]] }],
        ['Design the trader questionnaire', false, { stage: 'DOING', priority: 'MEDIUM', due: day(4) }],
        ['Get ethics approval', false, { stage: 'BLOCKED', priority: 'HIGH', due: day(-1) }],
        ['Interview 30 traders at Makola', false, { priority: 'HIGH', due: day(16) }],
        ['Data collected', false, { milestone: true, due: day(21) }],
        ['Analyse the results', false, { priority: 'MEDIUM', due: day(30) }],
        ['Write chapters 4 and 5', false, { due: day(40) }],
        ['Final copy submitted', false, { milestone: true, due: day(52) }],
      ]) }),
    goal(11, { kind: 'project', title: "Kofi's surprise birthday", category_id: 8, timeframe: 'WEEKLY', due_date: day(3),
      sub_plans: tasks([
        ['Book a table at Buka', true, { due: day(-3) }],
        ['Collect money from the group', false, { stage: 'DOING', due: day(1), priority: 'HIGH' }],
        ['Order the cake', false, { due: day(1), priority: 'HIGH' }],
        ['Make the playlist', false, { priority: 'LOW' }],
      ]) }),
    goal(12, { kind: 'project', title: 'Set up the catering website', category_id: 2, timeframe: 'MONTHLY', due_date: day(19),
      sub_plans: tasks([
        ['Buy the domain', true], ['Choose a simple template', true, { stage: 'DOING' }], ['Write the About page', false, { due: day(6) }],
        ['Add the menu and prices', false, { due: day(9) }], ['Website live', false, { milestone: true, due: day(14) }],
      ]) }),
  ];
  // Wire one of Ama's steps to a plan in her day (that is how "scheduled from a goal" shows)
  const stat = goals[0].sub_plans[3], photos = goals[1].sub_plans[2], friday = goals[2].sub_plans[2];

  let pid = 500;
  const plan = (f) => ({ id: ++pid, start: null, minutes: 30, repeat: 'NONE', days: [], until: null, private: false, subPlanId: null, marks: {}, kind: 'plan', icon: null, perWeek: null, ...f });
  const doneOn = (...ns) => Object.fromEntries(ns.map((n) => [day(n), 'DONE']));
  const dayPlans = [
    plan({ title: 'Morning run', date: day(-30), start: '05:45', minutes: 35, repeat: 'WEEKLY', days: [1, 3, 5], marks: doneOn(-2, 0, -5, -7, -9, -12) }),
    plan({ title: 'Quiet time and devotion', date: day(-40), start: '06:30', minutes: 20, repeat: 'DAILY', marks: doneOn(0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11) }),
    plan({ title: 'Revise Statistics, chapters 4 to 6', date: today, start: '08:00', minutes: 90, subPlanId: stat.id }),
    plan({ title: 'Lecture: Auditing', date: day(-30), start: '10:30', minutes: 120, repeat: 'WEEKLY', days: [1, 3] }),
    plan({ title: 'Photograph five dishes', date: today, start: '14:00', minutes: 60, subPlanId: photos.id }),
    plan({ title: 'Reply to catering enquiries', date: today, start: '16:30', minutes: 20 }),
    plan({ title: 'Read 20 pages', date: day(-20), start: '21:00', minutes: 30, repeat: 'DAILY', marks: doneOn(-1, -2, -3, -4, -6, -7, -8) }),
    plan({ title: '4 km steady run', date: day(2), start: '05:45', minutes: 40, subPlanId: friday.id }),
    plan({ title: 'Choir rehearsal', date: day(2), start: '17:00', minutes: 90 }),
    plan({ title: 'Full mock exam', date: day(3), start: '09:00', minutes: 180, subPlanId: goals[0].sub_plans[4].id }),
    plan({ title: 'Market run for the tasting', date: day(3), start: '14:00', minutes: 90 }),
    plan({ title: 'Plan next week', date: day(4), start: '19:00', minutes: 30 }),
    plan({ title: 'Group study with Kofi', date: day(-1), start: '15:00', minutes: 90, marks: doneOn(-1) }),
    plan({ title: 'Past paper: Taxation', date: day(-2), start: '13:00', minutes: 120, marks: doneOn(-2) }),
    plan({ title: 'Call Dr. Owusu\'s office', date: day(-1), start: '11:00', minutes: 15 }),
    plan({ title: 'Buy packaging samples', date: day(-2), start: '16:00', minutes: 45 }),
    // Habits (supabase/habits.sql): repeating plans marked as habits
    plan({ kind: 'habit', icon: '💧', title: 'Drink 8 glasses of water', date: day(-70), minutes: null, repeat: 'DAILY',
      marks: doneOn(...Array.from({ length: 60 }, (_, i) => -i - 1).filter((n) => ![-9, -23, -24, -41, -55].includes(n))) }),
    plan({ kind: 'habit', icon: '🏋️', title: 'Gym', date: day(-70), minutes: 60, repeat: 'DAILY', perWeek: 3,
      marks: doneOn(-1, -3, -6, -8, -10, -12, -15, -16, -19, -22, -24, -26, -29, -31, -36, -38, -40, -43, -45, -47) }),
    plan({ kind: 'habit', icon: '📵', title: 'No social media before 9 am', date: day(-35), minutes: null, repeat: 'WEEKLY', days: [1, 2, 3, 4, 5],
      marks: doneOn(...Array.from({ length: 34 }, (_, i) => -i - 1)) }),
  ];

  const journal = [
    { id: 1, kind: 'NOTE', date: day(-1), period: null, period_key: null, goal_id: null, title: 'A good study day', mood: 4, answers: {},
      body: 'Kofi explained marginal costing in a way that finally clicked. Two chapters left. I want to start earlier tomorrow so the afternoon is free for the food photos.', created_at: at(-1, 21), updated_at: at(-1, 21) },
    { id: 2, kind: 'GOAL', date: day(-6), period: null, period_key: null, goal_id: 9, title: null, mood: 5,
      answers: { went_well: 'I read every single day, even during exams.', hard: 'Late nights made mornings hard.', next: 'Keep the 6:30 quiet time.' }, body: '', created_at: at(-6, 20), updated_at: at(-6, 20) },
    { id: 3, kind: 'NOTE', date: day(-3), period: null, period_key: null, goal_id: null, title: 'First catering order!', mood: 5, answers: {},
      body: 'Auntie Efua ordered jollof and chicken for 20 people. GH₵ 500 put aside for the laptop.', created_at: at(-3, 19), updated_at: at(-3, 19) },
  ];

  const reviews = [
    { id: 1, goal_id: 9, goal_title: 'Finish the 30-day Bible reading plan', tier: 3, pct: 100, reviewed_at: at(-6) },
    { id: 2, goal_id: 3, goal_title: 'Run 5 km without stopping', tier: 1, pct: 50, reviewed_at: at(-1) },
  ];

  const kofi = { id: 'kofi', display_name: 'Kofi Asante', avatar_v: null, streak_count: 9, best_streak: 21, streak_active_today: true };
  const partners = { incoming: [], outgoing: [], partners: [{
    id: 7, partner: kofi, since: at(-60), unread: 2, chat_streak: { count: 6, me_today: true, them_today: true },
    last: { id: 3, mine: false, kind: 'TEXT', body: 'Done with my past paper 💪 your turn', at: at(0, 9) },
    my_shares: { goals: [1], day_plans: true }, their_shares: { goals: [], day_plans: true }, nickname: null, wallpaper: null,
  }] };

  // Calendar events (supabase/calendar_events.sql): lectures, church, a birthday, a trip, exam week
  let eid = 700;
  const ev = (f) => ({ id: ++eid, startTime: null, endTime: null, repeat: 'NONE', until: null, categoryId: null, location: null, notes: null, remind: null, ...f, end: f.end ?? f.start });
  const events = [
    ev({ title: 'Statistics lecture', start: day(-9), startTime: '10:30', endTime: '12:30', repeat: 'WEEKLY', categoryId: 1, location: 'Great Hall', remind: 15 }),
    ev({ title: 'Auditing tutorial', start: day(-8), startTime: '13:00', endTime: '14:00', repeat: 'WEEKLY', categoryId: 1, location: 'Room 12' }),
    ev({ title: 'Call with packaging supplier', start: today, startTime: '14:30', endTime: '15:15', categoryId: 2 }),
    ev({ title: 'Dentist', start: day(1), startTime: '09:00', endTime: '09:45', categoryId: 10, location: 'Ridge clinic', remind: 60 }),
    ev({ title: 'Sunday service', start: day(4), startTime: '09:00', endTime: '11:30', repeat: 'WEEKLY', categoryId: 3 }),
    ev({ title: 'Kofi\u2019s birthday', start: '2001-11-14', repeat: 'YEARLY', categoryId: 11 }),
    ev({ title: 'Trip to Cape Coast', start: day(16), end: day(18), categoryId: 8 }),
    ev({ title: 'Exam week', start: day(26), end: day(30), categoryId: 1 }),
    ev({ title: 'Independence Day', start: '1957-03-06', repeat: 'YEARLY' }),
    ev({ title: 'Mum\u2019s birthday', start: '1970-07-21', repeat: 'YEARLY', categoryId: 11 }),
  ];

  return {
    events,
    user: { id: 'ama', email: 'ama@example.com', display_name: 'Ama Mensah', nickname: 'Ama', avatar_v: null,
      streak_count: 12, best_streak: 18, streak_freezes: 1, rest_days: [7], last_active: today, streak_active_today: true,
      streak_protected: false, rest_today: false, daily_capacity_min: 420, digest_enabled: true, digest_time: '07:00',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, planning_day: 7, week_planned: true },
    categories: [
      { id: 1, name: 'School', color: '#3B6690', personal: false }, { id: 2, name: 'Work', color: '#2F4A6D', personal: false },
      { id: 3, name: 'Church', color: '#5E5A85', personal: false }, { id: 8, name: 'Personal', color: '#2F7470', personal: false },
      { id: 10, name: 'Health', color: '#4A7A58', personal: false }, { id: 11, name: 'Family', color: '#8A6440', personal: false },
      { id: 12, name: 'Finance', color: '#6F6A3C', personal: false }, { id: 9, name: 'Others', color: '#5B6573', personal: false },
    ],
    goals, dayPlans, journal, reviews, partners,
    together: { 7: { week_start: day(-2), today, wins: 3, win_streak: 2, history: [],
      goals: [{ id: 71, title: 'Both finish revision before the exams', emoji: '📚', why: 'So we walk in calm.', timeframe: 'MONTHLY', due_date: day(18), status: 'ACTIVE', started_by_me: false,
        plans: [{ id: 1, text: 'One past paper each, every week', who: 'EACH', me_done: true, them_done: true, done: false },
          { id: 2, text: 'Teach each other one hard topic', who: 'TOGETHER', me_done: false, them_done: false, done: false }] }],
      challenge: { kind: 'PLANS', target: 15, title: null, text: 'Most plans done this week', me: 11, them: 9, won: null, days: [], me_days: 3, them_days: 3, set_by_me: true } } },
    partnerView: { partner: kofi, shares: { goals: [], day_plans: true }, date: today, goals: [], today: [], scoreboard: { me: 11, them: 9 } },
    messages: [
      { id: 1, sender_id: 'kofi', kind: 'TEXT', body: 'Morning! Past paper at 8 or 9?', at: at(-1, 7) },
      { id: 2, sender_id: 'ama', kind: 'TEXT', body: '8. Then Statistics chapter 4 before the lecture.', at: at(-1, 7) },
      { id: 3, sender_id: 'kofi', kind: 'CHEER', body: '🔥', goal_title: 'Pass my final exams with a First Class', at: at(-1, 20) },
      { id: 4, sender_id: 'ama', kind: 'TEXT', body: 'Thank you 🙏 12 days now. Not breaking it this week.', at: at(-1, 20) },
      { id: 5, sender_id: 'kofi', kind: 'TEXT', body: 'Done with my past paper 💪 your turn', at: at(0, 8) },
      { id: 6, sender_id: 'ama', kind: 'TEXT', body: 'On it. Focus timer is running ⏱️', at: at(0, 9) },
    ],
    pages: {},
    avatars: {},
    money: money(),
    content: content(),
    databases: databases(),
  };
}
