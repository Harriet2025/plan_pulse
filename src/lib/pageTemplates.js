// Ready-made starting points for a new page. They are plain blocks (the same format the editor saves), so a page
// made from one is an ordinary page you can change freely. Written for Daylo's people: students, working
// professionals and small-business owners.

const id = () => Math.random().toString(36).slice(2, 10);
const B = (type, text = '', extra = {}) => ({ id: id(), type, text, ...(type === 'todo' ? { done: false } : {}), ...extra });

export const PAGE_TEMPLATES = [
  {
    key: 'study', name: 'Study notes', icon: '📚', hint: 'A lecture or chapter, with questions and a summary',
    title: 'Study notes',
    blocks: () => [
      B('callout', 'Course: … · Lecture or chapter: … · Date: …'),
      B('h', 'Key ideas'), B('bullet', ''), B('bullet', ''),
      B('h', 'Words to remember'), B('bullet', '**Term**: what it means'),
      B('h', 'Questions I still have'), B('todo', ''),
      B('toggle', 'Practice questions', { open: true }), B('numbered', '', { indent: 1 }),
      B('h', 'Summary in my own words'), B('p', ''),
    ],
  },
  {
    key: 'meeting', name: 'Meeting notes', icon: '🗒️', hint: 'Agenda, decisions and who does what',
    title: 'Meeting notes',
    blocks: () => [
      B('callout', 'Date: … · Who was there: …'),
      B('h', 'Agenda'), B('numbered', ''), B('numbered', ''),
      B('h', 'Notes'), B('bullet', ''),
      B('h', 'Decisions'), B('bullet', ''),
      B('h', 'Action items'), B('todo', 'Who: what, by when'),
    ],
  },
  {
    key: 'project', name: 'Project plan', icon: '🚀', hint: 'The aim, milestones, tasks and risks',
    title: 'Project plan',
    blocks: () => [
      B('callout', 'What does "done" look like? Write it in one sentence.'),
      B('h', 'Milestones'), B('numbered', 'First milestone · date'), B('numbered', 'Second milestone · date'),
      B('h', 'Tasks'), B('todo', ''), B('todo', ''),
      B('h', 'People and resources'), B('bullet', ''),
      B('h', 'Risks'), B('bullet', 'What could go wrong, and what I will do about it'),
      B('h', 'Links'), B('bullet', ''),
    ],
  },
  {
    key: 'week', name: 'Weekly plan', icon: '🗓️', hint: 'Your top three and each day of the week',
    title: 'This week',
    blocks: () => [
      B('h', 'Top 3 this week'), B('numbered', ''), B('numbered', ''), B('numbered', ''),
      ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Weekend'].flatMap((d) => [B('h3', d), B('todo', '')]),
      B('divider'),
      B('h', 'End of week'), B('quote', 'What went well, and what I will do differently next week.'),
    ],
  },
  {
    key: 'business', name: 'Business idea', icon: '💡', hint: 'Problem, customers, offer, costs and first steps',
    title: 'Business idea',
    blocks: () => [
      B('h', 'The problem'), B('p', 'Who has it, and how do they solve it today?'),
      B('h', 'My customers'), B('bullet', ''),
      B('h', 'What I will sell, and the price'), B('bullet', ''),
      B('h', 'Costs to start'), B('bullet', 'Item: amount'),
      B('h', 'First steps'), B('todo', 'Talk to five possible customers'), B('todo', ''),
      B('callout', 'The smallest version I can test this month: …'),
    ],
  },
  {
    key: 'revision', name: 'Exam revision', icon: '🎯', hint: 'Topics to cover before the exam date',
    title: 'Exam revision',
    blocks: () => [
      B('callout', 'Exam: … · Date: … · Weight: …'),
      B('h', 'Topics'), B('todo', ''), B('todo', ''), B('todo', ''),
      B('h', 'Past questions'), B('toggle', 'Year · question', { open: true }), B('p', 'My answer', { indent: 1 }),
      B('h', 'Formulas and facts'), B('code', ''),
      B('h', 'On the day'), B('bullet', 'What to bring'),
    ],
  },
  {
    key: 'reading', name: 'Reading list', icon: '📖', hint: 'Books to read, reading now, and notes',
    title: 'Reading list',
    blocks: () => [
      B('h', 'Reading now'), B('todo', ''),
      B('h', 'Next'), B('todo', ''), B('todo', ''),
      B('h', 'Finished'), B('toggle', 'Book title · what I learned', { open: true }), B('bullet', '', { indent: 1 }),
    ],
  },
  {
    key: 'recipe', name: 'Recipe', icon: '🍲', hint: 'Ingredients, steps and notes',
    title: 'Recipe',
    blocks: () => [
      B('callout', 'Serves: … · Time: …'),
      B('h', 'Ingredients'), B('bullet', ''), B('bullet', ''),
      B('h', 'Steps'), B('numbered', ''), B('numbered', ''),
      B('h', 'Notes'), B('p', ''),
    ],
  },
];

export const templateByKey = (key) => PAGE_TEMPLATES.find((t) => t.key === key) ?? null;
